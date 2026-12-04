// AI trend engine: researches the latest runway coverage (Paris, Milan, New York,
// London) with Claude + web search, turns it into structured trend data, and writes
// data/trends.json (+ data/trends.js for file:// use, + a dated history copy).
//
// Run:  cd trend-engine && npm install && node update-trends.mjs
// Auth: ant auth login   # or set ANTHROPIC_API_KEY  (CI uses the ANTHROPIC_API_KEY secret)

import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.join(here, '..', 'data');
const MODEL = 'claude-opus-5-5';

// Tags the app's catalog understands. Keep in sync with the `tags` used in catalog.js.
const TAGS = [
  'color-pop', 'purple', 'cobalt', 'red', 'yellow', 'pink', 'orange', 'green', 'blue', 'neutral',
  'peplum', 'pencil-skirt', 'skirts', 'low-rise', 'wide-leg', 'belted', 'cummerbund', 'clash-print', 'florals',
  'stripes', 'metallic', 'sheer', 'lace', 'fringe', 'boho', 'tailoring', 'body-skimming', 'preppy', 'denim',
  'sporty', 'minimal', 'oversized',
];

const TrendReport = z.object({
  season: z.string().describe('e.g. "Spring/Summer 2027"'),
  summary: z.string().describe('2-3 sentences on the overall direction of the season'),
  trends: z.array(z.object({
    id: z.string().describe('short kebab-case id'),
    name: z.string(),
    momentum: z.enum(['emerging', 'rising', 'peak', 'fading']),
    cities: z.array(z.string()).describe('fashion weeks where it showed, e.g. Paris, Milan, New York, London'),
    description: z.string().describe('one or two sentences, naming designers where the coverage does'),
    colors: z.array(z.object({ name: z.string(), hex: z.string().describe('#rrggbb') })),
    tags: z.array(z.enum(TAGS)).describe('catalog tags that identify pieces belonging to this trend'),
    tierNotes: z.object({
      luxury: z.string().describe('how a designer-budget shopper wears it'),
      mid: z.string().describe('how a mid-range shopper gets it'),
      value: z.string().describe('how to get the look at big-box / off-price stores'),
    }),
    sources: z.array(z.object({ title: z.string(), url: z.string() })),
  })),
});

const client = new Anthropic();

// Step 1: research. Claude searches the web and writes cited notes.
async function research(previous) {
  const today = new Date().toISOString().slice(0, 10);
  const prompt = `Today is ${today}. You are the trend analyst for a fashion app that dresses shoppers at three budgets: luxury designer, mid-range, and value (big-box and off-price stores).

Research the most recent womenswear and menswear shows at Paris, Milan, New York and London fashion weeks (the latest main season, plus any resort, pre-fall or couture shows since), and how those trends are reaching shoppers and retail. Prefer runway reviews and trend reports from established fashion publications and retailers.

Write research notes covering the 8 to 12 most important trends. Cover womenswear and menswear: where a trend shows in both, say how each wears it. For each one, give its name, the cities and designers it appeared at, the key colours (with approximate hex values), the key pieces and silhouettes, whether it is emerging, rising, at its peak or fading, and how it translates to each budget. Cite the URL of every source you used next to the claim it supports. Only include trends the coverage supports.

${previous ? `For continuity, here are the trends from the last run (${previous.generatedAt}). Keep any that are still current, update their momentum, and drop ones the coverage no longer supports:\n${previous.trends.map((t) => `- ${t.name} (${t.momentum})`).join('\n')}` : ''}`;

  const messages = [{ role: 'user', content: prompt }];
  const urls = new Set();
  for (let turn = 0; turn < 8; turn++) {
    const stream = client.beta.messages.stream({
      model: MODEL,
      max_tokens: 64000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'high' },
      tools: [{ type: 'web_search_20260209', name: 'web_search', max_uses: 25 }],
      messages,
    });
    const msg = await stream.finalMessage();
    for (const block of msg.content) {
      if (block.type === 'web_search_tool_result' && Array.isArray(block.content)) {
        for (const r of block.content) if (r.url) urls.add(r.url);
      }
    }
    if (msg.stop_reason === 'refusal') throw new Error(`Research was declined: ${msg.stop_details?.explanation || 'no reason given'}`);
    if (msg.stop_reason === 'pause_turn') { messages.push({ role: 'assistant', content: msg.content }); continue; }
    if (msg.stop_reason === 'max_tokens') throw new Error('Research notes hit max_tokens');
    const notes = msg.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n');
    return { notes, urls };
  }
  throw new Error('Research did not finish');
}

// Step 2: turn the notes into the app's trend schema.
async function structure(notes) {
  const res = await client.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    output_config: { effort: 'medium', format: zodOutputFormat(TrendReport) },
    messages: [{
      role: 'user',
      content: `Convert these research notes into the app's trend data. Use only facts and URLs that appear in the notes. For tags, choose the catalog tags that best identify matching pieces (colour tags for colour trends, piece tags such as pencil-skirt or peplum for silhouettes).\n\n<notes>\n${notes}\n</notes>`,
    }],
  });
  if (res.stop_reason === 'refusal') throw new Error('Structuring was declined');
  if (!res.parsed_output) throw new Error(`Could not parse trend data (stop_reason: ${res.stop_reason})`);
  return res.parsed_output;
}

function clean(report, urls) {
  const hex = /^#[0-9a-f]{6}$/i;
  const trends = report.trends.map((t) => ({
    ...t,
    colors: t.colors.filter((c) => hex.test(c.hex)),
    // Keep only sources that really came back from web search: no invented links.
    sources: t.sources.filter((s) => urls.has(s.url)),
  })).filter((t) => t.sources.length && t.tags.length);
  if (trends.length < 4) throw new Error(`Only ${trends.length} trends had verifiable sources; keeping the previous data`);
  return { season: report.season, generatedAt: new Date().toISOString().slice(0, 10), generatedBy: `trend engine (${MODEL} + web search)`, summary: report.summary, trends };
}

async function main() {
  const file = path.join(DATA, 'trends.json');
  const previous = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
  console.log('Researching runway coverage...');
  const { notes, urls } = await research(previous);
  console.log(`Got notes (${notes.length} chars, ${urls.size} search results). Structuring...`);
  const report = clean(await structure(notes), urls);
  fs.mkdirSync(path.join(DATA, 'history'), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(report, null, 2) + '\n');
  fs.writeFileSync(path.join(DATA, 'trends.js'), `// Generated from trends.json so the app also works when opened as a local file.\nwindow.TRENDS = ${JSON.stringify(report, null, 1)};\n`);
  fs.writeFileSync(path.join(DATA, 'history', `${report.generatedAt}.json`), JSON.stringify(report, null, 2) + '\n');
  console.log(`Wrote ${report.trends.length} trends for ${report.season}.`);
}

main().catch((err) => {
  if (err instanceof Anthropic.AuthenticationError) console.error('Not signed in: run `ant auth login` or set ANTHROPIC_API_KEY.');
  else if (err instanceof Anthropic.RateLimitError) console.error('Rate limited, try again later.');
  else if (err instanceof Anthropic.APIError) console.error(`API error ${err.status}: ${err.message}`);
  else console.error(err.message || err);
  process.exit(1);
});
