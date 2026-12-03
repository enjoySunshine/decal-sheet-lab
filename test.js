
import potpack from './index.js';
import test from 'node:test';
import assert from 'node:assert/strict';

const DECALS = {甲: [6, 2], 乙: [2, 7], 丙: [4, 4], 丁: [5, 3], 戊: [1, 7], 己: [3, 3]};
const SHEET_W = 9;
const SHEET_H = 10;

function sheet(order) {
    const boxes = [];
    for (const name of order) {
        const [w, h] = DECALS[name];
        boxes.push({name, w, h});
    }
    const stats = potpack(boxes);
    const placed = {};
    for (const box of boxes) placed[box.name] = [box.x, box.y];
    return {stats, boxes, placed};
}

// Paints the decals onto a grid and returns its cells.
function paint(boxes) {
    const grid = Array.from({length: SHEET_H}, () => new Array(SHEET_W).fill('.'));
    for (const box of boxes) {
        assert.ok(box.x >= 0 && box.y >= 0, `${box.name} starts inside the sheet`);
        assert.ok(box.x + box.w <= SHEET_W && box.y + box.h <= SHEET_H, `${box.name} stays on the sheet`);
        for (let y = box.y; y < box.y + box.h; y++) {
            for (let x = box.x; x < box.x + box.w; x++) {
                assert.equal(grid[y][x], '.', `${box.name} overlaps another decal at ${x},${y}`);
                grid[y][x] = box.name;
            }
        }
    }
    return grid;
}

// Checks the three holes the order sheet lists, without merging holes that touch
// corner to edge (the 2x4 top-right hole and the 1x3 hole beside 丁 share an edge).
function assertHoles(grid, holes) {
    let empty = 0;
    for (const row of grid) for (const cell of row) if (cell === '.') empty++;
    assert.equal(empty, 17, 'the sheet has exactly 17 empty cells');

    let total = 0;
    for (const hole of holes) {
        for (let y = hole.y; y < hole.y + hole.h; y++) {
            for (let x = hole.x; x < hole.x + hole.w; x++) {
                assert.equal(grid[y][x], '.', `hole at ${hole.x},${hole.y} overlaps a decal at ${x},${y}`);
            }
        }
        total += hole.w * hole.h;
    }
    assert.equal(total, 17, 'the three holes cover all the empty space');
}

const HOLES = [
    {name: 'top right', x: 7, y: 0, w: 2, h: 4},
    {name: 'right of 丁', x: 8, y: 4, w: 1, h: 3},
    {name: 'under 甲', x: 3, y: 9, w: 6, h: 1}
];

const SHEET_1_ORDER = ['甲', '乙', '丙', '丁', '戊', '己'];
const SHEET_2_ORDER = ['甲', '戊', '丙', '丁', '乙', '己'];

test('six props fill a nine by ten sheet', () => {
    for (const order of [SHEET_1_ORDER, SHEET_2_ORDER]) {
        const {stats, boxes} = sheet(order);
        const area = boxes.reduce((sum, box) => sum + box.w * box.h, 0);

        assert.equal(area, 73);
        assert.equal(stats.w, SHEET_W);
        assert.equal(stats.h, SHEET_H);
        assert.equal(stats.w * stats.h, 90);
        assert.equal(stats.w * stats.h - area, 17);
        assert.equal(Math.round(stats.fill * 10000) / 10000, 0.8111);
        assert.ok(Math.abs(stats.fill * 90 - 73) < 0.001);

        assertHoles(paint(boxes), HOLES);
    }
});

test('first sheet places 甲 last, off the top left corner', () => {
    const {boxes, placed} = sheet(SHEET_1_ORDER);

    assert.deepEqual(placed, {
        甲: [3, 7],
        乙: [0, 0],
        丙: [3, 0],
        丁: [3, 4],
        戊: [2, 0],
        己: [0, 7]
    });

    // 甲 is written first but packed last: its right edge is the sheet edge,
    // its bottom edge stops one row short of the sheet bottom.
    const jia = boxes.find(b => b.name === '甲');
    assert.equal(jia.x + jia.w, 9);
    assert.equal(jia.y + jia.h, 9);
    assert.notDeepEqual([jia.x, jia.y], [0, 0]);

    // 戊 sits between 乙 and 丙; 己 fills the bottom-left corner to the sheet bottom.
    assert.equal(placed.戊[0] + DECALS.戊[0], placed.丙[0]);
    assert.equal(placed.己[1] + DECALS.己[1], SHEET_H);
});

test('second sheet only swaps 戊 ahead of 乙', () => {
    const {boxes, placed} = sheet(SHEET_2_ORDER);
    const first = sheet(SHEET_1_ORDER).placed;

    assert.deepEqual(placed, {
        甲: [3, 7],
        乙: [1, 0],
        丙: [3, 0],
        丁: [3, 4],
        戊: [0, 0],
        己: [0, 7]
    });

    // 戊 hugs the left edge, 乙 starts at 1 and reaches 丙 at 3.
    assert.equal(placed.戊[0], 0);
    assert.equal(placed.乙[0], 1);
    assert.equal(placed.乙[0] + DECALS.乙[0], 3);
    assert.equal(placed.戊[0] + DECALS.戊[0], 1);

    // everything but 乙 and 戊 stays where the first sheet put it
    for (const name of ['甲', '丙', '丁', '己']) {
        assert.deepEqual(placed[name], first[name]);
    }

    // same three holes: top right, right of 丁, under 甲
    assertHoles(paint(boxes), HOLES);

    // 甲 still stops at row 9
    const jia = boxes.find(b => b.name === '甲');
    assert.equal(jia.y + jia.h, 9);
});

test('packs rectangles properly', () => {
    const boxes = [];
    for (let i = 1; i < 100; i++) {
        boxes.push({w: i, h: i, i});
    }
    const {w, h, fill} = potpack(boxes);

    assert.equal(w, 588);
    assert.equal(h, 595);
    assert.ok(fill > 0.93);

    assert.deepEqual(boxes.find(b => b.i === 1), {w: 1, h: 1, i: 1, x: 586, y: 416});
});
