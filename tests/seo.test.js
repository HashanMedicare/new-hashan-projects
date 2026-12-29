import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('robots.txt points to https://www.hashanprojects.in/sitemap.xml and blocks private routes', () => {
  const robots = readFileSync('public/robots.txt', 'utf8');
  assert.match(robots, /Sitemap:\s*https:\/\/www\.hashanprojects\.in\/sitemap\.xml/);
  assert.match(robots, /Disallow:\s*\/admin/);
  assert.match(robots, /Disallow:\s*\/cart/);
  assert.match(robots, /Disallow:\s*\/api\//);
});

test('public/sitemap.xml uses https://www.hashanprojects.in and excludes private routes', () => {
  const xml = readFileSync('public/sitemap.xml', 'utf8');
  assert.match(xml, /https:\/\/www\.hashanprojects\.in\//);
  assert.doesNotMatch(xml, /new-hashan-projects\.pages\.dev/);
  assert.doesNotMatch(xml, /\/admin<\/loc>/);
  assert.doesNotMatch(xml, /\/cart<\/loc>/);
});

test('index.html includes Organization, ElectronicsStore, WebSite JSON-LD and OG/Twitter tags', () => {
  const html = readFileSync('index.html', 'utf8');
  assert.match(html, /property="og:title"/);
  assert.match(html, /name="twitter:card"/);
  assert.match(html, /"@type":\s*\["Organization",\s*"ElectronicsStore"\]/);
  assert.match(html, /"@type":\s*"WebSite"/);
  assert.match(html, /rel="canonical"\s+href="https:\/\/www\.hashanprojects\.in\/"/);
});
