import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

const script = readFileSync(new URL("../history.js", import.meta.url), "utf8");
const editions = runInNewContext(script + "\neditions", { window: { addEventListener() {} } });

test("illustrated releases have unique deep links and run newest first", () => {
  assert.ok(editions.length);
  assert.equal(new Set(editions.map(item => item.tag)).size, editions.length);
  for (const [index, item] of editions.entries()) {
    assert.match(item.tag, /^v\d+\.\d+\.\d+$/);
    assert.equal(new Date(item.date).toISOString().slice(0, 10), item.date);
    if (index) assert.ok(editions[index - 1].date >= item.date);
  }
});

test("every release has bilingual stories and local artwork", () => {
  for (const { tag, stories } of editions) {
    assert.ok(stories.length, tag);
    for (const story of stories) {
      for (const lang of ["zh", "en"]) {
        assert.ok(story[lang].length >= 2 && story[lang].every(line => line.trim()), tag);
      }
      assert.match(story.image, /^[\w/-]+\.(webp|png|jpg|svg)$/);
      assert.ok(statSync(new URL("../assets/" + story.image, import.meta.url)).size, tag);
    }
  }
});
