/* QR Code Model 2, byte mode, for a static asset. No network calls.
   Placement follows the ISO zigzag, format bits, and Reed-Solomon steps
   used by the Nayuki reference generator. Mask 0–7 is chosen by penalty. */
"use strict";

const zlib = require("zlib");

const PAYLOAD = "https://www.hllrallypoint.com/";
const DARK = [0x12, 0x17, 0x10];
const LIGHT = [0xf3, 0xea, 0xd2];
const ECC_PER_BLOCK = [
  [-1, 7, 10, 15, 20, 26, 18],
  [-1, 10, 16, 26, 18, 24, 16],
  [-1, 13, 22, 18, 26, 18, 24],
  [-1, 17, 28, 22, 16, 22, 28]
];
const ECC_BLOCKS = [
  [-1, 1, 1, 1, 1, 1, 2],
  [-1, 1, 1, 1, 2, 2, 4],
  [-1, 1, 1, 2, 2, 4, 4],
  [-1, 1, 1, 2, 4, 4, 4]
];
const LEVELS = [
  { name: "L", ordinal: 0, formatBits: 1 },
  { name: "M", ordinal: 1, formatBits: 0 },
  { name: "Q", ordinal: 2, formatBits: 3 },
  { name: "H", ordinal: 3, formatBits: 2 }
];

function rsMul(x, y) {
  let z = 0;
  for (let i = 7; i >= 0; i -= 1) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z & 0xff;
}

function rsDivisor(degree) {
  const result = [];
  for (let i = 0; i < degree - 1; i += 1) result.push(0);
  result.push(1);
  let root = 1;
  for (let i = 0; i < degree; i += 1) {
    for (let j = 0; j < result.length; j += 1) {
      result[j] = rsMul(result[j], root);
      if (j + 1 < result.length) result[j] ^= result[j + 1];
    }
    root = rsMul(root, 0x02);
  }
  return result;
}

function rsRemainder(data, divisor) {
  const result = divisor.map(function () { return 0; });
  data.forEach(function (byte) {
    const factor = byte ^ result.shift();
    result.push(0);
    divisor.forEach(function (coef, index) {
      result[index] ^= rsMul(coef, factor);
    });
  });
  return result;
}

function rawModules(version) {
  let result = (16 * version + 128) * version + 64;
  if (version >= 2) {
    const numAlign = Math.floor(version / 7) + 2;
    result -= (25 * numAlign - 10) * numAlign - 55;
    if (version >= 7) result -= 36;
  }
  return result;
}

function dataCodewordCount(version, level) {
  return Math.floor(rawModules(version) / 8) -
    ECC_PER_BLOCK[level.ordinal][version] * ECC_BLOCKS[level.ordinal][version];
}

function appendBits(value, length, bits) {
  for (let i = length - 1; i >= 0; i -= 1) bits.push((value >>> i) & 1);
}

function byteCodewords(text, version, level) {
  const count = dataCodewordCount(version, level);
  const bits = [];
  appendBits(0x4, 4, bits);
  appendBits(text.length, version <= 9 ? 8 : 16, bits);
  for (let i = 0; i < text.length; i += 1) appendBits(text.charCodeAt(i), 8, bits);
  const capacity = count * 8;
  appendBits(0, Math.min(4, capacity - bits.length), bits);
  while (bits.length % 8 !== 0) bits.push(0);
  const pads = [0xec, 0x11];
  let pad = 0;
  while (bits.length < capacity) {
    appendBits(pads[pad], 8, bits);
    pad ^= 1;
  }
  const bytes = [];
  for (let i = 0; i < bits.length; i += 8) {
    let value = 0;
    for (let b = 0; b < 8; b += 1) value = (value << 1) | bits[i + b];
    bytes.push(value);
  }
  return bytes;
}

function interleave(data, version, level) {
  const numBlocks = ECC_BLOCKS[level.ordinal][version];
  const blockEccLen = ECC_PER_BLOCK[level.ordinal][version];
  const rawCodewords = Math.floor(rawModules(version) / 8);
  const numShortBlocks = numBlocks - rawCodewords % numBlocks;
  const shortBlockLen = Math.floor(rawCodewords / numBlocks);
  const divisor = rsDivisor(blockEccLen);
  const blocks = [];
  let offset = 0;
  for (let i = 0; i < numBlocks; i += 1) {
    const extra = i < numShortBlocks ? 0 : 1;
    const dat = data.slice(offset, offset + shortBlockLen - blockEccLen + extra);
    offset += dat.length;
    const ecc = rsRemainder(dat, divisor);
    if (i < numShortBlocks) dat.push(0);
    blocks.push(dat.concat(ecc));
  }
  const result = [];
  for (let i = 0; i < blocks[0].length; i += 1) {
    for (let j = 0; j < blocks.length; j += 1) {
      if (i !== shortBlockLen - blockEccLen || j >= numShortBlocks) result.push(blocks[j][i]);
    }
  }
  return result;
}

function alignmentPositions(version, size) {
  if (version === 1) return [];
  const numAlign = Math.floor(version / 7) + 2;
  const step = Math.floor((version * 8 + numAlign * 3 + 5) / (numAlign * 4 - 4)) * 2;
  const result = [6];
  for (let pos = size - 7; result.length < numAlign; pos -= step) result.splice(1, 0, pos);
  return result;
}

function functionGrid(version) {
  const size = version * 4 + 17;
  const isFunction = Array.from({ length: size }, function () { return Array(size).fill(false); });
  function mark(x, y) {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    isFunction[y][x] = true;
  }
  for (let i = 0; i < size; i += 1) {
    mark(6, i);
    mark(i, 6);
  }
  [ [3, 3], [size - 4, 3], [3, size - 4] ].forEach(function (center) {
    for (let dy = -4; dy <= 4; dy += 1) {
      for (let dx = -4; dx <= 4; dx += 1) mark(center[0] + dx, center[1] + dy);
    }
  });
  const positions = alignmentPositions(version, size);
  for (let i = 0; i < positions.length; i += 1) {
    for (let j = 0; j < positions.length; j += 1) {
      const corner = (i === 0 && j === 0) || (i === 0 && j === positions.length - 1) || (i === positions.length - 1 && j === 0);
      if (corner) continue;
      for (let dy = -2; dy <= 2; dy += 1) {
        for (let dx = -2; dx <= 2; dx += 1) mark(positions[i] + dx, positions[j] + dy);
      }
    }
  }
  for (let i = 0; i <= 5; i += 1) { mark(8, i); mark(i, 8); }
  mark(8, 7); mark(8, 8); mark(7, 8);
  for (let i = 9; i < 15; i += 1) mark(14 - i, 8);
  for (let i = 0; i < 8; i += 1) mark(size - 1 - i, 8);
  for (let i = 8; i < 15; i += 1) mark(8, size - 15 + i);
  mark(8, size - 8);
  return isFunction;
}

function formatBits(level, mask) {
  const data = (level.formatBits << 3) | mask;
  let rem = data;
  for (let i = 0; i < 10; i += 1) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  return ((data << 10) | (rem & 0x3ff)) ^ 0x5412;
}

function paintFormat(modules, level, mask) {
  const size = modules.length;
  const bits = formatBits(level, mask);
  function set(x, y, index) {
    modules[y][x] = ((bits >>> index) & 1) === 1;
  }
  for (let i = 0; i <= 5; i += 1) set(8, i, i);
  set(8, 7, 6);
  set(8, 8, 7);
  set(7, 8, 8);
  for (let i = 9; i < 15; i += 1) set(14 - i, 8, i);
  for (let i = 0; i < 8; i += 1) set(size - 1 - i, 8, i);
  for (let i = 8; i < 15; i += 1) set(8, size - 15 + i, i);
  modules[size - 8][8] = true;
}

function maskInvert(mask, x, y) {
  switch (mask) {
    case 0: return (x + y) % 2 === 0;
    case 1: return y % 2 === 0;
    case 2: return x % 3 === 0;
    case 3: return (x + y) % 3 === 0;
    case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
    case 5: return (x * y) % 2 + (x * y) % 3 === 0;
    case 6: return ((x * y) % 2 + (x * y) % 3) % 2 === 0;
    case 7: return ((x + y) % 2 + (x * y) % 3) % 2 === 0;
    default: return false;
  }
}

function applyMask(modules, isFunction, mask) {
  const size = modules.length;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (!isFunction[y][x] && maskInvert(mask, x, y)) modules[y][x] = !modules[y][x];
    }
  }
}

function penalty(modules) {
  const size = modules.length;
  let score = 0;
  function runs(line) {
    let color = false;
    let run = 0;
    line.forEach(function (dark) {
      if (dark === color) {
        run += 1;
        if (run === 5) score += 3;
        else if (run > 5) score += 1;
      } else {
        color = dark;
        run = 1;
      }
    });
  }
  for (let y = 0; y < size; y += 1) runs(modules[y]);
  for (let x = 0; x < size; x += 1) {
    const column = [];
    for (let y = 0; y < size; y += 1) column.push(modules[y][x]);
    runs(column);
  }
  for (let y = 0; y < size - 1; y += 1) {
    for (let x = 0; x < size - 1; x += 1) {
      const color = modules[y][x];
      if (color === modules[y][x + 1] && color === modules[y + 1][x] && color === modules[y + 1][x + 1]) score += 3;
    }
  }
  let dark = 0;
  modules.forEach(function (row) {
    row.forEach(function (cell) { if (cell) dark += 1; });
  });
  const total = size * size;
  const balance = Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1;
  score += balance * 10;
  return score;
}

function drawCodewords(modules, isFunction, bytes) {
  const size = modules.length;
  let index = 0;
  const total = bytes.length * 8;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert += 1) {
      for (let j = 0; j < 2; j += 1) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vert : vert;
        if (isFunction[y][x] || index >= total) continue;
        const byte = bytes[index >>> 3];
        modules[y][x] = ((byte >>> (7 - (index & 7))) & 1) === 1;
        index += 1;
      }
    }
  }
}

function paintFunctions(modules, version) {
  const size = modules.length;
  for (let i = 0; i < size; i += 1) {
    modules[6][i] = i % 2 === 0;
    modules[i][6] = i % 2 === 0;
  }
  function finder(cx, cy) {
    for (let dy = -4; dy <= 4; dy += 1) {
      for (let dx = -4; dx <= 4; dx += 1) {
        const x = cx + dx;
        const y = cy + dy;
        if (x < 0 || y < 0 || x >= size || y >= size) continue;
        const dist = Math.max(Math.abs(dx), Math.abs(dy));
        modules[y][x] = dist !== 2 && dist !== 4;
      }
    }
  }
  finder(3, 3);
  finder(size - 4, 3);
  finder(3, size - 4);
  const positions = alignmentPositions(version, size);
  for (let i = 0; i < positions.length; i += 1) {
    for (let j = 0; j < positions.length; j += 1) {
      const corner = (i === 0 && j === 0) || (i === 0 && j === positions.length - 1) || (i === positions.length - 1 && j === 0);
      if (corner) continue;
      const x = positions[i];
      const y = positions[j];
      for (let dy = -2; dy <= 2; dy += 1) {
        for (let dx = -2; dx <= 2; dx += 1) {
          modules[y + dy][x + dx] = Math.max(Math.abs(dx), Math.abs(dy)) !== 1;
        }
      }
    }
  }
}

function encodeModules(text) {
  const level = LEVELS[1];
  let version = 1;
  while (version <= 6 && byteCodewords(text, version, level).length > dataCodewordCount(version, level)) version += 1;
  if (version > 6) throw new Error("QR payload does not fit version 6-M");
  const size = version * 4 + 17;
  const isFunction = functionGrid(version);
  const modules = Array.from({ length: size }, function () { return Array(size).fill(false); });
  paintFunctions(modules, version);
  drawCodewords(modules, isFunction, interleave(byteCodewords(text, version, level), version, level));
  let best = 0;
  let bestScore = Infinity;
  for (let mask = 0; mask < 8; mask += 1) {
    applyMask(modules, isFunction, mask);
    paintFormat(modules, level, mask);
    const score = penalty(modules);
    if (score < bestScore) {
      best = mask;
      bestScore = score;
    }
    applyMask(modules, isFunction, mask);
  }
  applyMask(modules, isFunction, best);
  paintFormat(modules, level, best);
  return modules;
}

function readFormat(modules, copy) {
  const size = modules.length;
  let bits = 0;
  function take(index, x, y) {
    if (modules[y][x]) bits |= 1 << index;
  }
  if (copy === 0) {
    for (let i = 0; i <= 5; i += 1) take(i, 8, i);
    take(6, 8, 7);
    take(7, 8, 8);
    take(8, 7, 8);
    for (let i = 9; i < 15; i += 1) take(i, 14 - i, 8);
  } else {
    for (let i = 0; i < 8; i += 1) take(i, size - 1 - i, 8);
    for (let i = 8; i < 15; i += 1) take(i, 8, size - 15 + i);
  }
  return bits;
}

function matchFormat(bits) {
  for (let levelIndex = 0; levelIndex < LEVELS.length; levelIndex += 1) {
    for (let mask = 0; mask < 8; mask += 1) {
      if (formatBits(LEVELS[levelIndex], mask) === bits) return { level: LEVELS[levelIndex], mask: mask };
    }
  }
  return null;
}

function readCodewords(modules, isFunction, version) {
  const size = modules.length;
  const raw = Math.floor(rawModules(version) / 8);
  const bytes = [];
  let index = 0;
  let current = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert += 1) {
      for (let j = 0; j < 2; j += 1) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vert : vert;
        if (isFunction[y][x] || index >= raw * 8) continue;
        current = (current << 1) | (modules[y][x] ? 1 : 0);
        index += 1;
        if (index % 8 === 0) {
          bytes.push(current);
          current = 0;
        }
      }
    }
  }
  return bytes;
}

function dataBytes(codewords, version, level) {
  const numBlocks = ECC_BLOCKS[level.ordinal][version];
  const blockEccLen = ECC_PER_BLOCK[level.ordinal][version];
  const rawCodewords = codewords.length;
  const numShortBlocks = numBlocks - rawCodewords % numBlocks;
  const shortBlockLen = Math.floor(rawCodewords / numBlocks);
  const blocks = [];
  for (let i = 0; i < numBlocks; i += 1) {
    const dataLen = shortBlockLen - blockEccLen + (i < numShortBlocks ? 0 : 1);
    blocks.push({ data: [], ecc: [], dataLen: dataLen });
  }
  let cursor = 0;
  const maxData = shortBlockLen - blockEccLen + 1;
  for (let i = 0; i < maxData; i += 1) {
    for (let j = 0; j < numBlocks; j += 1) {
      if (i < blocks[j].dataLen) blocks[j].data.push(codewords[cursor++]);
    }
  }
  for (let i = 0; i < blockEccLen; i += 1) {
    for (let j = 0; j < numBlocks; j += 1) blocks[j].ecc.push(codewords[cursor++]);
  }
  const divisor = rsDivisor(blockEccLen);
  const data = [];
  blocks.forEach(function (block) {
    const remainder = rsRemainder(block.data.concat(block.ecc), divisor);
    if (remainder.some(function (value) { return value !== 0; })) {
      throw new Error("QR error correction did not match");
    }
    data.push.apply(data, block.data);
  });
  return data;
}

function parseBytes(data, version) {
  const bits = [];
  data.forEach(function (byte) {
    for (let i = 7; i >= 0; i -= 1) bits.push((byte >>> i) & 1);
  });
  let cursor = 0;
  function read(length) {
    let value = 0;
    for (let i = 0; i < length; i += 1) value = (value << 1) | bits[cursor++];
    return value;
  }
  const mode = read(4);
  if (mode !== 4) throw new Error("QR mode " + mode + " is not byte mode");
  const length = read(version <= 9 ? 8 : 16);
  let text = "";
  for (let i = 0; i < length; i += 1) text += String.fromCharCode(read(8));
  return text;
}

function decodeModules(modules) {
  const size = modules.length;
  const version = (size - 17) / 4;
  if (!Number.isInteger(version) || version < 1 || version > 6) throw new Error("Unsupported QR version");
  const found = matchFormat(readFormat(modules, 0)) || matchFormat(readFormat(modules, 1));
  if (!found) throw new Error("QR format bits were not recognized");
  const isFunction = functionGrid(version);
  const unmasked = modules.map(function (row) { return row.slice(); });
  applyMask(unmasked, isFunction, found.mask);
  const codewords = readCodewords(unmasked, isFunction, version);
  return parseBytes(dataBytes(codewords, version, found.level), version);
}

function svgDocument(modules) {
  const quiet = 4;
  const size = modules.length + quiet * 2;
  let path = "";
  for (let y = 0; y < modules.length; y += 1) {
    for (let x = 0; x < modules.length; x += 1) {
      if (!modules[y][x]) continue;
      path += "M" + (x + quiet) + " " + (y + quiet) + "h1v1h-1z";
    }
  }
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + size + " " + size + '" width="' + (size * 10) + '" height="' + (size * 10) + '" shape-rendering="crispEdges" role="img" aria-labelledby="qrTitle">',
    '  <title id="qrTitle">QR code for https://www.hllrallypoint.com/</title>',
    '  <rect width="100%" height="100%" fill="#f3ead2"/>',
    '  <path fill="#121710" d="' + path + '"/>',
    "</svg>",
    ""
  ].join("\n");
}

function crc32(buf) {
  let crc = ~0;
  for (let i = 0; i < buf.length; i += 1) {
    crc ^= buf[i];
    for (let k = 0; k < 8; k += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return ~crc >>> 0;
}

function pngChunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), 8 + data.length);
  return out;
}

function pngBuffer(modules) {
  const scale = 10;
  const quiet = 4;
  const size = (modules.length + quiet * 2) * scale;
  const raw = Buffer.alloc((size * 3 + 1) * size);
  let offset = 0;
  for (let y = 0; y < size; y += 1) {
    raw[offset++] = 0;
    const my = Math.floor(y / scale) - quiet;
    for (let x = 0; x < size; x += 1) {
      const mx = Math.floor(x / scale) - quiet;
      const on = my >= 0 && mx >= 0 && my < modules.length && mx < modules.length && modules[my][mx];
      const color = on ? DARK : LIGHT;
      raw[offset++] = color[0];
      raw[offset++] = color[1];
      raw[offset++] = color[2];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", zlib.deflateSync(raw)),
    pngChunk("IEND", Buffer.alloc(0))
  ]);
}

function trimMatrix(grid) {
  let minX = grid.length;
  let minY = grid.length;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < grid.length; y += 1) {
    for (let x = 0; x < grid.length; x += 1) {
      if (!grid[y][x]) continue;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  const modules = [];
  for (let y = minY; y <= maxY; y += 1) modules.push(grid[y].slice(minX, maxX + 1));
  return modules;
}

function decodeSvg(svg) {
  const viewBox = svg.match(/viewBox="0 0 (\d+) (\d+)"/);
  if (!viewBox) throw new Error("QR SVG has no viewBox");
  const size = Number(viewBox[1]);
  const grid = Array.from({ length: size }, function () { return Array(size).fill(false); });
  const path = svg.match(/<path\b[^>]*\sfill="#121710"[^>]*\sd="([^"]*)"/);
  if (!path) throw new Error("QR SVG has no module path");
  const command = /M(\d+) (\d+)h1v1h-1z/g;
  let match;
  while ((match = command.exec(path[1]))) grid[Number(match[2])][Number(match[1])] = true;
  return decodeModules(trimMatrix(grid));
}

function unfilter(filter, row, previous, channels) {
  function left(index) { return index >= channels ? row[index - channels] : 0; }
  function up(index) { return previous[index] || 0; }
  function paeth(a, b, c) {
    const estimate = a + b - c;
    const pa = Math.abs(estimate - a);
    const pb = Math.abs(estimate - b);
    const pc = Math.abs(estimate - c);
    if (pa <= pb && pa <= pc) return a;
    if (pb <= pc) return b;
    return c;
  }
  for (let i = 0; i < row.length; i += 1) {
    const value = row[i];
    if (filter === 1) row[i] = (value + left(i)) & 0xff;
    else if (filter === 2) row[i] = (value + up(i)) & 0xff;
    else if (filter === 3) row[i] = (value + Math.floor((left(i) + up(i)) / 2)) & 0xff;
    else if (filter === 4) row[i] = (value + paeth(left(i), up(i), i >= channels ? previous[i - channels] : 0)) & 0xff;
    else if (filter !== 0) throw new Error("PNG filter " + filter);
  }
}

function decodePng(buf) {
  if (buf.toString("ascii", 1, 4) !== "PNG") throw new Error("Not a PNG");
  let offset = 8;
  let width = 0;
  let height = 0;
  let colorType = 0;
  const idat = [];
  while (offset < buf.length) {
    const length = buf.readUInt32BE(offset);
    const type = buf.toString("ascii", offset + 4, offset + 8);
    const data = buf.subarray(offset + 8, offset + 8 + length);
    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      colorType = data[9];
    } else if (type === "IDAT") idat.push(data);
    else if (type === "IEND") break;
    offset += 12 + length;
  }
  const channels = colorType === 2 ? 3 : colorType === 6 ? 4 : 0;
  if (!channels || !width || !height) throw new Error("Unsupported PNG");
  const inflated = zlib.inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  let cursor = 0;
  let previous = Buffer.alloc(stride);
  const pixels = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y += 1) {
    const filter = inflated[cursor++];
    const row = Buffer.from(inflated.subarray(cursor, cursor + stride));
    cursor += stride;
    unfilter(filter, row, previous, channels);
    row.copy(pixels, y * stride);
    previous = row;
  }
  function darkAt(x, y) {
    return pixels[(y * width + x) * channels] < 128;
  }
  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!darkAt(x, y)) continue;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  let run = 0;
  for (let x = minX; x <= maxX; x += 1) {
    if (!darkAt(x, minY)) break;
    run += 1;
  }
  const scale = run / 7;
  const count = Math.round((maxX - minX + 1) / scale);
  const modules = [];
  for (let y = 0; y < count; y += 1) {
    const row = [];
    const py = Math.floor(minY + y * scale + scale / 2);
    for (let x = 0; x < count; x += 1) {
      const px = Math.floor(minX + x * scale + scale / 2);
      row.push(darkAt(px, py));
    }
    modules.push(row);
  }
  return decodeModules(modules);
}

module.exports = {
  PAYLOAD: PAYLOAD,
  encodeModules: encodeModules,
  decodeModules: decodeModules,
  svgDocument: svgDocument,
  pngBuffer: pngBuffer,
  decodeSvg: decodeSvg,
  decodePng: decodePng
};
