import assert from "node:assert/strict";
import { evaluateSelection, getRiskForCount, hasAnyValidCapture } from "../src/scoring.js";

function score(faces) {
  return evaluateSelection(faces).score;
}

function valid(faces) {
  return evaluateSelection(faces).valid;
}

assert.equal(score([1]), 100, "single 1 scores 100");
assert.equal(score([5]), 50, "single 5 scores 50");
assert.equal(valid([2]), false, "single 2 does not score");
assert.equal(valid([2, 2]), false, "pair does not score");

assert.equal(score([1, 1, 1]), 1000, "triple 1 scores 1000");
assert.equal(score([2, 2, 2]), 200, "triple 2 scores 200");
assert.equal(score([3, 3, 3]), 300, "triple 3 scores 300");
assert.equal(score([4, 4, 4]), 400, "triple 4 scores 400");
assert.equal(score([5, 5, 5]), 500, "triple 5 scores 500");
assert.equal(score([6, 6, 6]), 600, "triple 6 scores 600");

assert.equal(score([2, 2, 2, 2]), 400, "four of a kind doubles triple");
assert.equal(score([6, 6, 6, 6, 6]), 1800, "five of a kind triples triple");

assert.equal(score([1, 2, 3, 4, 5]), 750, "sequence 1-2-3-4-5 scores 750");
assert.equal(score([2, 3, 4, 5, 6]), 750, "sequence 2-3-4-5-6 scores 750");

assert.equal(score([2, 2, 2, 1]), 300, "triple plus single 1 is valid");
assert.equal(score([3, 3, 3, 5]), 350, "triple plus single 5 is valid");
assert.equal(valid([2, 3, 4]), false, "mixed non-scoring selection is invalid");

assert.equal(hasAnyValidCapture([2, 3, 4, 6]), false, "roll with no singles or triples busts");
assert.equal(hasAnyValidCapture([2, 3, 4, 5]), true, "roll with 5 has a capture");

assert.deepEqual(getRiskForCount(2), { chance: "44,4%", level: "Alto" });

console.log("Scoring tests OK");
