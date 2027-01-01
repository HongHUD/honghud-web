import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { test } from "node:test";

const read = file => readFileSync(new URL("../" + file, import.meta.url), "utf8");
const home = read("index.html");
const policy = read("privacy.html");

test("the download area and footer link to a local privacy notice even without scripts", () => {
  const links = home.match(/<a href="\/privacy" data-i18n="privacyLink">隐私政策<\/a>/g);
  assert.equal(links?.length, 2);
  assert.match(home, /class="reporting-note".*默认发送.*设置中关闭.*href="\/privacy"/);
  assert.match(home, /class="footer-links">\s*<a href="\/privacy"/);
  assert.match(home, /id="community"/);
  assert.doesNotMatch(policy, /<script\b|<iframe\b|<form\b/i);
  for (const [, file] of policy.matchAll(/(?:href|src)="\/([^"#]+)"/g)) {
    assert.ok(statSync(new URL("../" + file, import.meta.url)).isFile(), file);
  }
});

test("both languages cover the desktop controls, recipient, retention and contact link", () => {
  for (const lang of ["zh", "en"]) {
    assert.ok(policy.includes('href="#' + lang + '"'));
    const text = policy.split('<article id="' + lang + '"')[1]?.split("</article>")[0];
    assert.ok(text);
    for (const phrase of ["v0.0.13", "关闭统计", "发送使用与运行质量统计", "quality.honghud.app",
      "Cloudflare", "60", "UTC", "D1", "4 KiB", 'href="/#community"']) {
      assert.ok(text.includes(phrase), lang + " " + phrase);
    }
    assert.match(text, lang === "zh" ? /默认开启/ : /on by default/);
    assert.match(text, lang === "zh" ? /亚太地区/ : /Asia Pacific/);
  }
});

test("the privacy notice blocks scripts and automatic analytics injection on Cloudflare Pages", () => {
  const rules = read("_headers").replaceAll("\r\n", "\n").trim().split(/\n(?=\/)/);
  for (const path of ["/privacy", "/privacy.html"]) {
    const rule = rules.find(block => block.startsWith(path + "\n"));
    assert.ok(rule, path);
    assert.match(rule, /Cache-Control: .*no-transform/);
    assert.match(rule, /Content-Security-Policy: default-src 'none'/);
    assert.doesNotMatch(rule, /script-src|connect-src/);
    assert.match(rule, /Referrer-Policy: no-referrer/);
  }
});
