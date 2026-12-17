#!/usr/bin/env node
// Generated from scanner/src/cli.ts by npm run build. Node.js 18+, no packages to install.

// scanner/src/cli.ts
import fs2 from "node:fs";
import os from "node:os";
import path6 from "node:path";
import { pathToFileURL } from "node:url";

// scanner/src/baseline.ts
import { createHash, randomBytes } from "node:crypto";
import path5 from "node:path";

// scanner/src/inputs.ts
import fs from "node:fs";
import path2 from "node:path";

// node_modules/smol-toml/dist/error.js
function getLineColFromPtr(string, ptr) {
  let lines = string.slice(0, ptr).split(/\r?\n/);
  return [lines.length, lines.pop().length + 1];
}
function makeCodeBlock(string, line, column) {
  let lines = string.split(/\r?\n/);
  let codeblock = "";
  let numberLen = (Math.log10(line + 1) | 0) + 1;
  for (let i = line - 1; i <= line + 1; i++) {
    let l = lines[i - 1];
    if (!l)
      continue;
    codeblock += i.toString().padEnd(numberLen, " ");
    codeblock += ":  ";
    codeblock += l;
    codeblock += "\n";
    if (i === line) {
      codeblock += " ".repeat(numberLen + column + 2);
      codeblock += "^\n";
    }
  }
  return codeblock;
}
var TomlError = class _TomlError extends Error {
  line;
  column;
  codeblock;
  constructor(message, options) {
    const [line, column] = getLineColFromPtr(options.toml, options.ptr);
    const codeblock = makeCodeBlock(options.toml, line, column);
    super(`Invalid TOML document: ${message}

${codeblock}`, options);
    this.line = line;
    this.column = column;
    this.codeblock = codeblock;
  }
  /** @internal */
  static x(message, ctx, ptr) {
    throw new _TomlError(message, { toml: ctx.s, ptr: ptr ?? ctx.p });
  }
};

// node_modules/smol-toml/dist/primitive.js
function parseString(ctx) {
  let startPtr = ctx.p;
  let c = ctx.s.charCodeAt(ctx.p++);
  let first = c;
  let isLiteral = c === 39;
  let isMultiline = c === ctx.s.charCodeAt(ctx.p) && c === ctx.s.charCodeAt(ctx.p + 1);
  if (isMultiline) {
    if ((c = ctx.s.charCodeAt(ctx.p += 2)) === 10)
      ctx.p++;
    else if (c === 13 && ctx.s.charCodeAt(ctx.p + 1) === 10)
      ctx.p += 2;
  }
  let parsed = "";
  let sliceStart = ctx.p;
  let state = 0;
  for (; ctx.p < ctx.s.length; ctx.p++) {
    c = ctx.s.charCodeAt(ctx.p);
    if (isMultiline && (c === 10 || c === 13 && ctx.s.charCodeAt(ctx.p + 1) === 10)) {
      state = state && 3;
    } else if (c < 32 && c !== 9 || c === 127) {
      TomlError.x("control characters are not allowed in strings", ctx);
    } else if ((!state || state === 3) && c === first && (!isMultiline || ctx.s.charCodeAt(ctx.p + 1) === first && ctx.s.charCodeAt(ctx.p + 2) === first)) {
      if (isMultiline) {
        if (ctx.s.charCodeAt(ctx.p + 3) === first)
          ctx.p++;
        if (ctx.s.charCodeAt(ctx.p + 3) === first)
          ctx.p++;
      }
      if (!state) {
        let s = ctx.s.slice(sliceStart, ctx.p);
        parsed = parsed ? parsed + s : s;
      }
      ctx.p += isMultiline ? 3 : 1;
      return parsed;
    } else if (!state) {
      if (!isLiteral && c === 92) {
        parsed += ctx.s.slice(sliceStart, sliceStart = ctx.p);
        state = 1;
      }
    } else if (state === 1) {
      if (c === 120 || c === 117 || c === 85) {
        let errPtr = ctx.p++ - 1;
        let value = 0;
        let len = c === 120 ? 2 : c === 117 ? 4 : 8;
        for (let j = 0; j < len; j++, ctx.p++) {
          let hex = ctx.s.charCodeAt(ctx.p);
          let digit = (
            /* 0-9 */
            hex >= 48 && hex <= 57 ? hex - 48 : (
              /* A-F */
              hex >= 65 && hex <= 70 ? hex - 65 + 10 : (
                /* a-f */
                hex >= 97 && hex <= 102 ? hex - 97 + 10 : -1
              )
            )
          );
          if (digit < 0)
            TomlError.x("invalid non-hex character in unicode escape", ctx);
          value = value << 4 | digit;
        }
        if (value < 0 || value > 1114111 || value >= 55296 && value <= 57343) {
          TomlError.x("invalid unicode escape", ctx, errPtr);
        }
        parsed += String.fromCodePoint(value);
        sliceStart = ctx.p--;
        state = 0;
      } else if (isMultiline && (c === 32 || c === 9)) {
        state = 2;
      } else {
        if (c === 98)
          parsed += "\b";
        else if (c === 116)
          parsed += "	";
        else if (c === 110)
          parsed += "\n";
        else if (c === 102)
          parsed += "\f";
        else if (c === 114)
          parsed += "\r";
        else if (c === 101)
          parsed += "\x1B";
        else if (c === 34)
          parsed += '"';
        else if (c === 92)
          parsed += "\\";
        else
          TomlError.x("unrecognised escape sequence", ctx);
        sliceStart = ctx.p + 1;
        state = 0;
      }
    } else if (c !== 32 && c !== 9) {
      if (state === 2)
        TomlError.x("invalid escape: only line-ending whitespace may be escaped", ctx, sliceStart);
      state = !isLiteral && c === 92 ? 1 : 0;
      sliceStart = ctx.p;
    }
  }
  TomlError.x("unfinished string", ctx, startPtr);
}

// node_modules/smol-toml/dist/date.js
var DATE_TIME_RE = /^(\d{4}-\d{2}-\d{2})?[Tt ]?(?:(\d{2}):\d{2}(?::\d{2}(?:\.\d+)?)?)?(Z|z|[-+]\d{2}:\d{2})?$/i;
var TomlDate = class _TomlDate extends Date {
  #hasDate = false;
  #hasTime = false;
  #offset = null;
  constructor(date, fasttype, unsafeDelim) {
    let hasDate = true;
    let hasTime = true;
    let offset = "Z";
    let c;
    if (typeof date === "string") {
      if (fasttype)
        prep: {
          if (fasttype < 3) {
            if (+date.slice(11, 13) > 23) {
              date = "";
              break prep;
            }
            if (fasttype === 2) {
              offset = null;
              date += "Z";
            } else if ((c = date.charCodeAt(date.length - 1)) !== 90 && c !== 122) {
              offset = date.slice(date.length - 6);
            }
            if (unsafeDelim)
              date = date.slice(0, 10) + "T" + date.slice(11);
          } else if (fasttype === 4) {
            date = +date.slice(0, 2) > 23 ? "" : `0000-01-01T${date}Z`;
          }
          hasDate = fasttype !== 4;
          hasTime = fasttype !== 3;
        }
      else {
        let match = date.match(DATE_TIME_RE);
        if (match) {
          if (!match[1]) {
            hasDate = false;
            date = `0000-01-01T${date}`;
          }
          hasTime = !!match[2];
          hasTime && date[10] === " " && (date = date.replace(" ", "T"));
          if (match[2] && +match[2] > 23) {
            date = "";
          } else {
            offset = match[3] || null;
            if (!offset && hasTime)
              date += "Z";
          }
        } else {
          date = "";
        }
      }
    }
    super(date);
    if (!isNaN(this.getTime())) {
      this.#hasDate = hasDate;
      this.#hasTime = hasTime;
      this.#offset = offset;
    }
  }
  isDateTime() {
    return this.#hasDate && this.#hasTime;
  }
  isLocal() {
    return !this.#hasDate || !this.#hasTime || !this.#offset;
  }
  isDate() {
    return this.#hasDate && !this.#hasTime;
  }
  isTime() {
    return this.#hasTime && !this.#hasDate;
  }
  isValid() {
    return this.#hasDate || this.#hasTime;
  }
  toISOString() {
    let iso = super.toISOString();
    if (this.isDate())
      return iso.slice(0, 10);
    if (this.isTime())
      return iso.slice(11, 23);
    if (this.#offset === null)
      return iso.slice(0, -1);
    if (this.#offset === "Z" || this.#offset === "z")
      return iso;
    let offset = +this.#offset.slice(1, 3) * 60 + +this.#offset.slice(4, 6);
    offset = this.#offset[0] === "-" ? offset : -offset;
    let offsetDate = new Date(this.getTime() - offset * 6e4);
    return offsetDate.toISOString().slice(0, -1) + this.#offset;
  }
  static wrapAsOffsetDateTime(jsDate, offset = "Z") {
    let date = new _TomlDate(jsDate);
    date.#offset = offset;
    return date;
  }
  static wrapAsLocalDateTime(jsDate) {
    let date = new _TomlDate(jsDate);
    date.#offset = null;
    return date;
  }
  static wrapAsLocalDate(jsDate) {
    let date = new _TomlDate(jsDate);
    date.#hasTime = false;
    date.#offset = null;
    return date;
  }
  static wrapAsLocalTime(jsDate) {
    let date = new _TomlDate(jsDate);
    date.#hasDate = false;
    date.#offset = null;
    return date;
  }
};

// node_modules/smol-toml/dist/extract.js
function isDigit(char, base = 10) {
  return base === 16 ? char > 47 && char < 58 || char > 64 && char < 71 || char > 96 && char < 103 : char > 47 && char < 48 + base;
}
function isEndOfValue(char, delim) {
  return char === 32 || char === 9 || char === 10 || char === 13 || // Structure end or next value delimiter
  delim && (char === delim || char === 44) || // Comment
  char === 35;
}
function extractValue(ctx, end) {
  let errPtr = ctx.p;
  let c = ctx.s.charCodeAt(ctx.p);
  if (c === 91 || c === 123) {
    ctx.d-- || TomlError.x("document contains excessively nested structures. aborting.", ctx);
    let value = c === 91 ? parseArray(ctx) : parseInlineTable(ctx);
    ctx.d++;
    return value;
  }
  if (c === 34 || c === 39) {
    return parseString(ctx);
  }
  if (c === 116) {
    if (ctx.s.charCodeAt(++ctx.p) !== 114 || ctx.s.charCodeAt(++ctx.p) !== 117 || ctx.s.charCodeAt(++ctx.p) !== 101)
      TomlError.x("invalid value", ctx, errPtr);
    return ctx.p++, true;
  }
  if (c === 102) {
    if (ctx.s.charCodeAt(++ctx.p) !== 97 || ctx.s.charCodeAt(++ctx.p) !== 108 || ctx.s.charCodeAt(++ctx.p) !== 115 || ctx.s.charCodeAt(++ctx.p) !== 101)
      TomlError.x("invalid value", ctx, errPtr);
    return ctx.p++, false;
  }
  if (c === 43 || c === 45) {
    return parseNumber(ctx, ctx.p, ctx.s.charCodeAt(++ctx.p), 44 - c, end);
  }
  if (ctx.s.charCodeAt(ctx.p + 4) === 45 && ctx.s.charCodeAt(ctx.p + 7) === 45) {
    return parseDate(ctx, c, end);
  }
  if (ctx.s.charCodeAt(ctx.p + 2) === 58) {
    return parseTime(ctx, c, end);
  }
  return parseNumber(ctx, ctx.p, c, 0, end);
}
function parseNumber(ctx, startPtr, startChr, sign, endChr) {
  let c = startChr;
  let state = 0;
  let hasUnderscores = false;
  if (c === 105) {
    if (ctx.s.charCodeAt(++ctx.p) !== 110 || ctx.s.charCodeAt(++ctx.p) !== 102)
      TomlError.x("invalid value", ctx, startPtr);
    return ctx.p++, (sign || 1) / 0;
  }
  if (c === 110) {
    if (ctx.s.charCodeAt(++ctx.p) !== 97 || ctx.s.charCodeAt(++ctx.p) !== 110)
      TomlError.x("invalid value", ctx, startPtr);
    return ctx.p++, NaN;
  }
  if (c === 48) {
    if (++ctx.p >= ctx.s.length || isEndOfValue(c = ctx.s.charCodeAt(ctx.p), endChr))
      return ctx.bi === true ? 0n : 0;
    if (!sign) {
      if (c === 120)
        return parseIntegerBaseN(ctx, startPtr, 16, endChr);
      else if (c === 98)
        return parseIntegerBaseN(ctx, startPtr, 2, endChr);
      else if (c === 111)
        return parseIntegerBaseN(ctx, startPtr, 8, endChr);
    }
    if (c === 46)
      state = 2;
    else if (c === 101 || c === 69)
      state = 4;
    else
      TomlError.x("illegal leading zero", ctx, startPtr);
  } else if (!isDigit(c))
    TomlError.x("invalid value", ctx, startPtr);
  while (++ctx.p < ctx.s.length && (c = ctx.s.charCodeAt(ctx.p), !isEndOfValue(c, endChr))) {
    if (!state)
      state = 1;
    if (c === 95) {
      if (!(state & 1))
        TomlError.x("illegal underscore", ctx);
      state += 11;
      hasUnderscores = true;
    } else if (state === 1 && c === 46)
      state = 2;
    else if ((state === 1 || state === 3) && (c === 101 || c === 69))
      state = 4;
    else if (state === 4 && (c === 43 || c === 45)) {
      state = 6;
    } else if (!isDigit(c))
      TomlError.x(`illegal character in numeric literal`, ctx);
    else if (state > 9)
      state -= 11;
    else if (!(state & 1))
      state++;
  }
  if (!state) {
    let val = (startChr - 48) * (sign || 1);
    return ctx.bi === true ? BigInt(val) : val;
  }
  if (!(state & 1))
    TomlError.x("unfinished numeric value", ctx, startPtr);
  let str = ctx.s.slice(startPtr, ctx.p);
  if (hasUnderscores)
    str = str.replaceAll("_", "");
  return state > 1 ? parseFloat(str) : parseInteger(ctx, str, 10, startPtr);
}
function parseIntegerBaseN(ctx, startPtr, base, endChr) {
  let c, underscore = 1;
  while (++ctx.p < ctx.s.length && (c = ctx.s.charCodeAt(ctx.p), !isEndOfValue(c, endChr))) {
    if (c === 95) {
      if (underscore & 1)
        TomlError.x("illegal underscore", ctx);
      underscore = 3;
    } else if (!isDigit(c, base))
      TomlError.x(`illegal character in numeric literal`, ctx);
    else if (underscore & 1)
      underscore--;
  }
  if (underscore & 1)
    TomlError.x("unfinished numeric value", ctx);
  let str = ctx.s.slice(startPtr + 2, ctx.p);
  if (underscore)
    str = str.replaceAll("_", "");
  return parseInteger(ctx, str, base, startPtr);
}
function parseInteger(ctx, str, base, startPtr) {
  if (ctx.bi !== true)
    int: {
      let val = parseInt(str, base);
      if (!Number.isSafeInteger(val)) {
        if (ctx.bi)
          break int;
        TomlError.x("integer value cannot be represented losslessly", ctx, startPtr);
      }
      return val;
    }
  return base === 10 ? BigInt(str) : BigInt((base === 2 ? "0b" : base === 8 ? "0o" : "0x") + str);
}
function parseDate(ctx, c, endChr) {
  let startPtr = ctx.p++, unsafeSeparator;
  if (!isDigit(c) || !isDigit(ctx.s.charCodeAt(ctx.p++)) || !isDigit(ctx.s.charCodeAt(ctx.p++)) || !isDigit(ctx.s.charCodeAt(ctx.p++))) {
    return parseNumber(ctx, ctx.p = startPtr, c, 0, endChr);
  }
  ctx.p += 5;
  if (!isDigit(ctx.s.charCodeAt(ctx.p++)))
    TomlError.x("invalid date-time: date part is malformed", ctx, startPtr);
  if (ctx.p >= ctx.s.length || ((c = ctx.s.charCodeAt(ctx.p)) !== 32 || (unsafeSeparator = true, !isDigit(ctx.s.charCodeAt(ctx.p + 1)))) && c !== 84 && c !== 116) {
    let t2 = ctx.s.slice(startPtr, ctx.p);
    return readDate(ctx, t2, 3, false, startPtr);
  }
  if (ctx.s.charCodeAt(ctx.p += 3) !== 58)
    TomlError.x("invalid date-time: time part is malformed", ctx, startPtr);
  if (ctx.s.charCodeAt(ctx.p += 3) === 58)
    ctx.p += 3;
  if (ctx.s.charCodeAt(ctx.p) === 46)
    while (isDigit(ctx.s.charCodeAt(++ctx.p)))
      ;
  if (c = ctx.s.charCodeAt(ctx.p)) {
    if (c === 90 || c === 122) {
      let t2 = ctx.s.slice(startPtr, ++ctx.p);
      return readDate(ctx, t2, 1, unsafeSeparator, startPtr, "[+00:00]");
    }
    if (c === 43 || c === 45) {
      let t2 = ctx.s.slice(startPtr, ctx.p += 6);
      return readDate(ctx, t2, 1, unsafeSeparator, startPtr, !ctx.ld && "[" + ctx.s.slice(ctx.p - 6, ctx.p) + "]");
    }
  }
  let t = ctx.s.slice(startPtr, ctx.p);
  return readDate(ctx, t, 2, unsafeSeparator, startPtr);
}
function parseTime(ctx, c, endChr) {
  let start = ctx.p;
  if (!isDigit(c) || !isDigit(ctx.s.charCodeAt(++ctx.p))) {
    return parseNumber(ctx, --ctx.p, c, 0, endChr);
  }
  if (ctx.s.charCodeAt(ctx.p += 4) === 58)
    ctx.p += 3;
  if (ctx.s.charCodeAt(ctx.p) === 46)
    while (isDigit(ctx.s.charCodeAt(++ctx.p)))
      ;
  let t = ctx.s.slice(start, ctx.p);
  return readDate(ctx, t, 4, false, start);
}
function readDate(ctx, str, type, unsafeDelim, errPtr, temporalSuffix) {
  if (ctx.ld) {
    let date = new TomlDate(str, type, unsafeDelim);
    if (!date.isValid())
      TomlError.x("invalid date", ctx, errPtr);
    return date;
  }
  try {
    if (temporalSuffix)
      str += temporalSuffix;
    switch (type) {
      case 1:
        return Temporal.ZonedDateTime.from(str);
      case 2:
        return Temporal.PlainDateTime.from(str);
      case 3:
        return Temporal.PlainDate.from(str);
      case 4:
        return Temporal.PlainTime.from(str);
    }
  } catch (e) {
    TomlError.x(e instanceof Error ? e.message : "" + e, ctx, errPtr);
  }
}

// node_modules/smol-toml/dist/util.js
function skipComment(ctx) {
  for (; ctx.p < ctx.s.length; ctx.p++) {
    let c = ctx.s.charCodeAt(ctx.p);
    if (c === 10)
      break;
    if (c === 13 && ctx.s.charCodeAt(ctx.p + 1) === 10) {
      ctx.p++;
      break;
    }
    if (c < 32 && c !== 9 || c === 127) {
      TomlError.x("control characters are not allowed in comments", ctx);
    }
  }
}
function skipVoid(ctx, banNewLines, banComments) {
  let c;
  while (ctx.p < ctx.s.length) {
    while (ctx.p < ctx.s.length && ((c = ctx.s.charCodeAt(ctx.p)) === 32 || c === 9 || !banNewLines && (c === 10 || c === 13 && ctx.s.charCodeAt(ctx.p + 1) === 10)))
      ctx.p++;
    if (banComments || c !== 35)
      break;
    skipComment(ctx);
  }
}

// node_modules/smol-toml/dist/struct.js
function parseKey(ctx, end = 61) {
  let startPtr;
  let state = 0;
  let parsed = [];
  let sliceStart;
  let c = ctx.s.charCodeAt(startPtr = ctx.p);
  do {
    if (c === end) {
      if (!state)
        TomlError.x("unexpected end of key", ctx);
      if (state === 1)
        parsed.push(ctx.s.slice(sliceStart, ctx.p));
      return ctx.p++, parsed;
    } else if (c === 46) {
      if (!state)
        TomlError.x("illegal empty bare key", ctx);
      if (state === 1)
        parsed.push(ctx.s.slice(sliceStart, ctx.p));
      state = 0;
    } else if (!state && (c === 34 || c === 39)) {
      if (c === ctx.s.charCodeAt(ctx.p + 1) && c === ctx.s.charCodeAt(ctx.p + 2))
        TomlError.x("illegal quoted key: multiline strings are not allowed", ctx);
      parsed.push(parseString(ctx));
      state = 2;
      ctx.p--;
    } else if (c === 32 || c === 9) {
      if (state === 1) {
        parsed.push(ctx.s.slice(sliceStart, ctx.p));
        state = 2;
      }
    } else if (state === 2 || c < 48 && c !== 45 || c > 57 && c < 65 || c > 90 && c < 97 && c !== 95 || c > 122) {
      TomlError.x("illegal character in key", ctx);
    } else if (!state) {
      state = 1;
      sliceStart = ctx.p;
    }
  } while (c = ctx.s.charCodeAt(++ctx.p));
  TomlError.x("incomplete key-value: cannot find end of key", ctx, startPtr);
}
function parseInlineTable(ctx) {
  let startPtr = ctx.p++;
  let res = /* @__PURE__ */ Object.create(null);
  let seen = /* @__PURE__ */ new Set();
  let c;
  while (ctx.p < ctx.s.length) {
    skipVoid(ctx);
    if ((c = ctx.s.charCodeAt(ctx.p)) === 125) {
      ctx.p++;
      return res;
    }
    let k;
    let t = res;
    let hasOwn = false;
    let errPtr = ctx.p;
    let key = parseKey(ctx);
    for (let i = 0; i < key.length; i++) {
      if (i)
        t = hasOwn ? t[k] : t[k] = /* @__PURE__ */ Object.create(null);
      k = key[i];
      if ((hasOwn = Object.hasOwn(t, k)) && (typeof t[k] !== "object" || seen.has(t[k]))) {
        TomlError.x("trying to redefine an already defined value", ctx, errPtr);
      }
      let unsafe = k === "__proto__";
      if (ctx.uk && (unsafe || k === "constructor")) {
        t = ctx.uk !== 1 && TomlError.x("document contains an unsafe property", ctx, errPtr);
        break;
      }
      if (!hasOwn && unsafe) {
        Object.defineProperty(t, k, { enumerable: true, configurable: true, writable: true });
      }
    }
    if (hasOwn) {
      TomlError.x("trying to redefine an already defined value", ctx, errPtr);
    }
    skipVoid(ctx, true, true);
    let value = extractValue(
      ctx,
      125
      /* } */
    );
    if (t && typeof (t[k] = value) === "object")
      seen.add(value);
    skipVoid(ctx);
    if ((c = ctx.s.charCodeAt(ctx.p++)) === 125) {
      return res;
    }
    if (c !== 44)
      TomlError.x("expected comma or end of structure", ctx, ctx.p - 1);
  }
  TomlError.x("unfinished table", ctx, startPtr);
}
function parseArray(ctx) {
  let startPtr = ctx.p++;
  let res = [];
  let c;
  while (ctx.p < ctx.s.length) {
    skipVoid(ctx);
    if ((c = ctx.s.charCodeAt(ctx.p)) === 93) {
      ctx.p++;
      return res;
    }
    res.push(extractValue(
      ctx,
      93
      /* ] */
    ));
    skipVoid(ctx);
    if ((c = ctx.s.charCodeAt(ctx.p++)) === 93) {
      return res;
    }
    if (c !== 44)
      TomlError.x("expected comma or end of structure", ctx, ctx.p - 1);
  }
  TomlError.x("unfinished array", ctx, startPtr);
}

// node_modules/smol-toml/dist/parse.js
function peekTable(ctx, key, table, meta, type) {
  let t = table;
  let m = meta;
  let k;
  let hasOwn = false;
  let state;
  for (let i = 0; i < key.length; i++) {
    if (i) {
      t = hasOwn ? t[k] : t[k] = /* @__PURE__ */ Object.create(null);
      m = (state = m[k]).c;
      if (type === 0 && (state.t === 1 || state.t === 2)) {
        return null;
      }
      if (state.t === 2) {
        let l = t.length - 1;
        t = t[l];
        m = m[l].c;
      }
    }
    k = key[i];
    if ((hasOwn = Object.hasOwn(t, k)) && m[k]?.t === 0 && m[k]?.d) {
      return null;
    }
    if (!hasOwn) {
      let unsafe = k === "__proto__";
      if (ctx.uk && (unsafe || k === "constructor"))
        return false;
      if (unsafe) {
        Object.defineProperty(t, k, { enumerable: true, configurable: true, writable: true });
        Object.defineProperty(m, k, { enumerable: true, configurable: true, writable: true });
      }
      m[k] = {
        t: i < key.length - 1 && type === 2 ? 3 : type,
        d: false,
        i: 0,
        c: /* @__PURE__ */ Object.create(null)
      };
    }
  }
  state = m[k];
  if (state.t !== type && !(type === 1 && state.t === 3)) {
    return null;
  }
  if (type === 2) {
    if (!state.d) {
      state.d = true;
      t[k] = [];
    }
    t[k].push(t = /* @__PURE__ */ Object.create(null));
    state.c[state.i++] = state = { t: 1, d: false, i: 0, c: /* @__PURE__ */ Object.create(null) };
  }
  if (state.d) {
    return null;
  }
  state.d = true;
  if (type === 1) {
    t = hasOwn ? t[k] : t[k] = /* @__PURE__ */ Object.create(null);
  } else if (type === 0 && hasOwn) {
    return null;
  }
  return [k, t, state.c];
}
function validateTablePeek(ctx, peek, ptr) {
  if (peek === null || ctx.uk === 2)
    TomlError.x(peek === null ? "trying to redefine an already defined table or value" : "document contains an unsafe property", ctx, ptr);
}
function parse(toml, options = {}) {
  let ctx = {
    s: toml,
    p: 0,
    d: options.maxDepth ?? 1e3,
    bi: options.integersAsBigInt ?? false,
    ld: options.useLegacyDate ?? true,
    uk: options.unsafeKeyBehaviour === "throw" ? 2 : options.unsafeKeyBehaviour === "drop" ? 1 : 0
  };
  let res = /* @__PURE__ */ Object.create(null);
  let meta = /* @__PURE__ */ Object.create(null);
  let tmp;
  let skipping = false;
  let tbl = res;
  let m = meta;
  if (toml.charCodeAt(0) === 65279)
    ctx.p++;
  skipVoid(ctx);
  while (ctx.p < toml.length) {
    if (toml.charCodeAt(ctx.p) === 91) {
      let isTableArray = toml.charCodeAt(++ctx.p) === 91;
      tmp = ctx.p += +isTableArray;
      skipping = false;
      let k = parseKey(
        ctx,
        93
        /* ] */
      );
      if (isTableArray) {
        if (toml.charCodeAt(ctx.p) !== 93) {
          TomlError.x("expected end of table array declaration", ctx);
        }
        ctx.p++;
      }
      let p = peekTable(
        ctx,
        k,
        res,
        meta,
        isTableArray ? 2 : 1
        /* Type.EXPLICIT */
      );
      if (!p) {
        validateTablePeek(ctx, p, tmp);
        skipping = true;
      } else {
        m = p[2];
        tbl = p[1];
      }
    } else {
      tmp = ctx.p;
      let k = parseKey(ctx);
      let p = peekTable(
        ctx,
        k,
        tbl,
        m,
        0
        /* Type.DOTTED */
      );
      if (!p && !skipping)
        validateTablePeek(ctx, p, tmp);
      skipVoid(ctx, true, true);
      let v = extractValue(ctx, void 0);
      if (p && !skipping)
        p[1][p[0]] = v;
    }
    skipVoid(ctx, true);
    if (ctx.p < toml.length && (tmp = toml.charCodeAt(ctx.p)) !== 10 && (tmp !== 13 || toml.charCodeAt(ctx.p + 1) !== 10)) {
      TomlError.x("each key-value declaration must be followed by an end-of-line", ctx);
    }
    skipVoid(ctx);
  }
  return res;
}

// node_modules/smol-toml/dist/stringify.js
var HAS_WELLFORMED = !!"".isWellFormed;

// scanner/src/source-lines.ts
import path from "node:path";

// scanner/src/model.ts
var isMap = (value) => typeof value === "object" && value !== null && !Array.isArray(value) && !(value instanceof Date);

// scanner/src/source-lines.ts
var SourceLines = class {
  constructor(root) {
    this.root = root;
  }
  root;
  lines = /* @__PURE__ */ new WeakMap();
  relative(full) {
    const relative = path.relative(this.root, full);
    const parts = relative.split(path.sep);
    if (path.isAbsolute(relative) || parts.some((part) => part === ".." || part.toLowerCase() === ".git" || /[\\:\x00-\x1f\x7f-\x9f\u2028\u2029]/.test(part)))
      throw Object.assign(new Error(), { code: "OUTSIDE_REPOSITORY" });
    return parts.map(encodeURIComponent).join("/");
  }
  marker(full, keepFirst = false) {
    const uri = this.relative(full);
    let count = 0;
    return (parent, key, line) => {
      if (++count > 3e5) throw Object.assign(new Error(), { code: "LOCATION_LIMIT" });
      let fields = this.lines.get(parent);
      if (!fields) this.lines.set(parent, fields = /* @__PURE__ */ new Map());
      if (!keepFirst || !fields.has(key)) fields.set(key, { uri, line });
    };
  }
  get(parent, key) {
    if (!parent || typeof parent !== "object") return void 0;
    return this.lines.get(parent)?.get(String(key));
  }
};
function indexJson(text, doc, mark) {
  const stack = [];
  let line = 1;
  for (const [token] of text.matchAll(/\r\n?|\n|"(?:[^"\\]|\\.)*"|[{}\[\]]|[^\s,:"{}\[\]]+/g)) {
    if (token[0] === "\n" || token[0] === "\r") {
      line++;
      continue;
    }
    if (token === "}" || token === "]") {
      stack.pop();
      continue;
    }
    const frame = stack.at(-1);
    let value = doc;
    if (frame) {
      if (frame.index < 0 && frame.key === void 0) {
        frame.key = JSON.parse(token);
        continue;
      }
      const key = frame.key ?? String(frame.index++);
      frame.key = void 0;
      const parent = frame.value;
      value = void 0;
      if ((isMap(parent) || Array.isArray(parent)) && Object.hasOwn(parent, key)) {
        mark(parent, key, line);
        value = Array.isArray(parent) ? parent[Number(key)] : parent[key];
      }
    }
    if (token === "{" || token === "[") {
      if (stack.length >= 64) throw Object.assign(new Error(), { code: "LOCATION_LIMIT" });
      stack.push({ value, index: token === "[" ? 0 : -1 });
    }
  }
}
function serverLocator(lines, list, key, raw, codex) {
  const server = lines.get(list, key);
  if (!isMap(raw)) return () => server;
  const zed = !codex && isMap(raw.command) && typeof raw.command.path === "string" ? raw.command : void 0;
  const transport = !codex && !zed && isMap(raw.transport) ? raw.transport : void 0;
  return (field, member) => {
    if (field === ".oauth.client_secret") return lines.get(raw.oauth, "client_secret") ?? server;
    const arg = /^\.args\[(\d+)\]$/.exec(field);
    const name = arg ? "args" : field.slice(1);
    const nested = zed && ["command", "args", "env"].includes(name) ? zed : transport && ["command", "args", "env", "url", "headers"].includes(name) ? transport : void 0;
    const actual = zed && name === "command" ? "path" : name;
    const parent = nested && nested[actual] != null ? nested : raw;
    const item = arg?.[1] ?? member;
    const point = item === void 0 ? void 0 : lines.get(parent[actual], item);
    return point ?? lines.get(parent, actual) ?? server;
  };
}

// scanner/src/toml-lines.ts
function indexToml(text, doc, mark) {
  let offset = 0;
  let line = 1;
  let table = doc;
  function advance() {
    const ch = text[offset++];
    if (ch === "\n") line++;
    return ch;
  }
  function trivia() {
    while (offset < text.length) {
      if (text[offset] === "#") {
        while (offset < text.length && advance() !== "\n") {
        }
      } else if (/\s/.test(text[offset])) advance();
      else break;
    }
  }
  function expect(token) {
    if (text[offset] !== token) throw Object.assign(new Error(), { code: "UNKNOWN_LOCATION" });
    advance();
  }
  function skipString() {
    const quote = advance();
    const multiline = text.startsWith(quote + quote, offset);
    if (multiline) offset += 2;
    while (offset < text.length) {
      const ch = advance();
      if (ch === "\\" && quote === '"') advance();
      else if (ch === quote) {
        if (!multiline) return;
        const start = offset - 1;
        while (text[offset] === quote) advance();
        if (offset - start >= 3) return;
      }
    }
  }
  function keyPath(parent) {
    do {
      trivia();
      const start = offset;
      let key;
      if (text[offset] === '"' || text[offset] === "'") {
        skipString();
        key = String(parse("key = " + text.slice(start, offset)).key);
      } else {
        while (offset < text.length && /[A-Za-z0-9_-]/.test(text[offset])) advance();
        key = text.slice(start, offset);
      }
      if (parent === doc && key !== "mcp_servers") parent = void 0;
      if (isMap(parent) && Object.hasOwn(parent, key)) {
        mark(parent, key, line);
        parent = parent[key];
      } else parent = void 0;
      trivia();
      if (text[offset] !== ".") break;
      advance();
    } while (offset < text.length);
    return parent;
  }
  function assignment2(parent) {
    const value = keyPath(parent);
    expect("=");
    trivia();
    skipValue(value);
  }
  function skipValue(value) {
    const first = text[offset];
    if (first === '"' || first === "'") return skipString();
    if (first !== "[" && first !== "{") {
      while (offset < text.length && !/[\n,#\]}]/.test(text[offset])) advance();
      return;
    }
    const end = first === "[" ? "]" : "}";
    advance();
    trivia();
    let i = 0;
    while (offset < text.length && text[offset] !== end) {
      if (first === "[") {
        const array = Array.isArray(value) ? value : void 0;
        if (array) mark(array, String(i), line);
        skipValue(array?.[i++]);
      } else assignment2(value);
      trivia();
      if (text[offset] !== ",") break;
      advance();
      trivia();
    }
    expect(end);
  }
  trivia();
  while (offset < text.length) {
    if (text[offset] === "[") {
      advance();
      const arrayTable = text[offset] === "[";
      if (arrayTable) advance();
      table = keyPath(doc);
      expect("]");
      if (arrayTable) {
        expect("]");
        table = void 0;
      }
    } else assignment2(table);
    trivia();
  }
}

// scanner/src/inputs.ts
var MAX_BYTES = 8 * 1024 * 1024;
var MAX_WALK_DIRS = 2e3;
var MAX_WALK_DEPTH = 5;
var skippedWalkDirs = /* @__PURE__ */ new Set([
  ".git",
  "node_modules",
  ".next",
  "dist",
  "build",
  "out",
  "target",
  "vendor",
  ".venv",
  "venv",
  "__pycache__"
]);
function projectInputs(root, join) {
  const project = (source, client, file, shared = false) => ({ source, file, origin: { client, scope: "project" }, shared });
  return {
    root: project("Claude Code project", "Claude Code / VS Code", join(root, ".mcp.json")),
    cursor: project("Cursor project", "Cursor", join(root, ".cursor", "mcp.json")),
    vscode: project("VS Code project", "VS Code", join(root, ".vscode", "mcp.json")),
    codex: project("Codex project", "Codex", join(root, ".codex", "config.toml"), true)
  };
}
function explicitInput(source, file) {
  const client = file.toLowerCase().endsWith(".toml") ? "Codex" : null;
  return { source, file, origin: { client, scope: "unknown" } };
}
function automaticInputs(platform, home, cwd, env) {
  const win = platform === "win32";
  const paths = win ? path2.win32 : path2.posix;
  const join = (base, ...parts) => /^[\\/]{2}/.test(base) ? base : paths.join(base, ...parts);
  const app = win ? env.APPDATA || join(home, "AppData", "Roaming") : platform === "darwin" ? join(home, "Library", "Application Support") : env.XDG_CONFIG_HOME || join(home, ".config");
  const xdg = win ? app : env.XDG_CONFIG_HOME || join(home, ".config");
  const managed = win ? join(env.ProgramFiles || env.PROGRAMFILES || "C:\\Program Files", "ClaudeCode") : platform === "darwin" ? "/Library/Application Support/ClaudeCode" : "/etc/claude-code";
  const user = (source, file, client = source, shared = false) => ({ source, file, origin: { client, scope: "user" }, shared });
  const extension = (id, name) => join(app, "Code", "User", "globalStorage", id, "settings", name);
  const { root, cursor, vscode, codex } = projectInputs(cwd, join);
  return [
    user("Claude Desktop", join(app, "Claude", "claude_desktop_config.json")),
    user("Cursor user", join(home, ".cursor", "mcp.json"), "Cursor"),
    cursor,
    user("Claude Code user", join(home, ".claude.json"), "Claude Code", true),
    root,
    { source: "Claude Code managed", file: join(managed, "managed-mcp.json"), origin: { client: "Claude Code", scope: "managed" } },
    user("Windsurf", join(home, ".codeium", "windsurf", "mcp_config.json")),
    vscode,
    user("VS Code user", join(app, "Code", "User", "mcp.json"), "VS Code"),
    user("VS Code settings", join(app, "Code", "User", "settings.json"), "VS Code", true),
    { source: "VS Code workspace settings", file: join(cwd, ".vscode", "settings.json"), origin: vscode.origin, shared: true },
    user("Cline", extension("saoudrizwan.claude-dev", "cline_mcp_settings.json")),
    user("Roo Code", extension("rooveterinaryinc.roo-cline", "mcp_settings.json")),
    user("Zed", join(win ? app : xdg, win ? "Zed" : "zed", "settings.json"), "Zed", true),
    user("Continue", join(home, ".continue", "config.json"), "Continue", true),
    user("Gemini CLI user", join(home, ".gemini", "settings.json"), "Gemini CLI", true),
    { source: "Gemini CLI project", file: join(cwd, ".gemini", "settings.json"), origin: { client: "Gemini CLI", scope: "project" }, shared: true },
    user("Codex user", join(env.CODEX_HOME || join(home, ".codex"), "config.toml"), "Codex", true),
    codex,
    user("VS Code Copilot", join(env.COPILOT_HOME || join(home, ".copilot"), "mcp-config.json"), "VS Code"),
    user("Cline CLI", env.CLINE_MCP_SETTINGS_PATH || join(home, ".cline", "data", "settings", "cline_mcp_settings.json"), "Cline")
  ];
}
function locations(platform, home, cwd, env = {}) {
  return automaticInputs(platform, home, cwd, env).map(({ source, file }) => [source, file]);
}
function parseConfig(text) {
  return parseJsonConfig(text);
}
function parseJsonConfig(text, mark) {
  const cleaned = text.replace(/^\uFEFF/, "").replace(
    /"(?:[^"\\\r\n]|\\.)*"|\/\/[^\r\n]*|\/\*[\s\S]*?\*\//g,
    (token) => token.startsWith("/") ? mark ? token.replace(/[^\r\n]+/g, " ") : " " : token
  ).replace(/"(?:[^"\\\r\n]|\\.)*"|,(?=\s*[}\]])/g, (token) => token === "," ? "" : token);
  const doc = JSON.parse(cleaned);
  if (mark) indexJson(cleaned, doc, mark);
  return doc;
}
var inputMessages = {
  OUTSIDE_REPOSITORY: "Use a safe file or directory inside the selected repository.",
  LOCATION_LIMIT: "Source location indexing exceeded the input limits.",
  UNKNOWN_LOCATION: "Could not map all findings to source lines.",
  UNSAFE_PATH: "UNC and device paths are not supported. Use a local directory.",
  SYMLINK: "Symlink or junction rejected. Inspect the real local file with --path.",
  NOT_FILE: "Expected a regular configuration file.",
  NOT_DIRECTORY: "Expected a workspace directory.",
  TOO_LARGE: "Configuration exceeds the 8 MiB limit.",
  CHANGED: "File size changed during the scan. Retry after saving.",
  INVALID_BASELINE: "Invalid baseline version, scope or server evidence. Export a new baseline for this input.",
  INVALID_POLICY: "Invalid policy version, rule, exception scope or expiry date.",
  INVALID_PERMISSIONS: "Unsupported permission declaration. Check tool lists and enablement settings.",
  COMPARISON_LIMIT: "Baseline comparison exceeded the server, grant or size limit.",
  INCOMPLETE_COMPARISON: "Comparison requires a complete configuration or a recognized empty server list.",
  INVALID_LOCKFILE: "Expected an npm lockfile with lockfileVersion 2 or 3 and a packages object.",
  INVALID_TOML: "Invalid or unsupported TOML.",
  INVALID_JSON: "Invalid JSON or JSONC.",
  INVALID_CONFIG: "Expected a configuration object.",
  NOT_FOUND: "Local file or directory not found.",
  PERMISSION_DENIED: "Permission denied. Check local read access.",
  READ_FAILED: "Could not read the local input."
};
function inputError(code) {
  throw Object.assign(new Error(), { code });
}
function errorCode(error) {
  return error instanceof Error && "code" in error && typeof error.code === "string" ? error.code : "";
}
function knownError(code) {
  return Object.hasOwn(inputMessages, code);
}
function reportError(source, error, shared = false) {
  let code = errorCode(error);
  if (code === "EACCES" || code === "EPERM") code = "PERMISSION_DENIED";
  if (code === "ENOENT" || code === "ENOTDIR") code = "NOT_FOUND";
  if (code === "ELOOP") code = "SYMLINK";
  if (error instanceof SyntaxError) code = "INVALID_JSON";
  if (!knownError(code)) return { source, code: "READ_FAILED", message: inputMessages.READ_FAILED };
  if (code === "SYMLINK" && shared) {
    return {
      source,
      code,
      message: "Linked shared settings skipped. MCP entries could not be checked. Review the target and pass its real local path with --path."
    };
  }
  return { source, code, message: inputMessages[code] };
}
function resolveLocalPath(target) {
  if (/^[\\/]{2}/.test(target)) inputError("UNSAFE_PATH");
  const full = path2.resolve(target);
  if (/^[\\/]{2}/.test(full)) inputError("UNSAFE_PATH");
  return full;
}
function assertSafeChain(full, expectDir = false) {
  const root = path2.parse(full).root;
  const parts = full.slice(root.length).split(path2.sep).filter(Boolean);
  let current = root;
  for (let idx = 0; idx < parts.length - 1; idx++) {
    current = path2.join(current, parts[idx]);
    if (process.platform === "darwin" && idx === 0 && ["tmp", "var", "etc"].includes(parts[0])) continue;
    if (fs.lstatSync(current).isSymbolicLink()) inputError("SYMLINK");
  }
  const st = fs.lstatSync(full);
  if (st.isSymbolicLink()) inputError("SYMLINK");
  if (expectDir ? !st.isDirectory() : !st.isFile()) inputError(expectDir ? "NOT_DIRECTORY" : "NOT_FILE");
}
function repositoryLines(root) {
  const full = resolveLocalPath(root);
  assertSafeChain(full, true);
  if (path2.parse(full).root === full) inputError("OUTSIDE_REPOSITORY");
  return new SourceLines(full);
}
function readText(full) {
  assertSafeChain(full);
  const fd = fs.openSync(
    full,
    fs.constants.O_RDONLY | (fs.constants.O_NONBLOCK || 0) | (fs.constants.O_NOFOLLOW || 0)
  );
  try {
    const stat = fs.fstatSync(fd);
    if (!stat.isFile()) inputError("NOT_FILE");
    if (stat.size > MAX_BYTES) inputError("TOO_LARGE");
    const buf = Buffer.alloc(stat.size + 1);
    let bytes = 0;
    while (bytes < buf.length) {
      const n = fs.readSync(fd, buf, bytes, buf.length - bytes, null);
      if (!n) break;
      bytes += n;
    }
    if (bytes !== stat.size) inputError("CHANGED");
    return buf.toString("utf8", 0, bytes);
  } finally {
    fs.closeSync(fd);
  }
}
function readLocalJson(file, lines, index = false) {
  const full = resolveLocalPath(file);
  const mark = index ? lines?.marker(full) : void 0;
  if (!index) lines?.relative(full);
  const text = readText(full).replace(/^\uFEFF/, "");
  const doc = JSON.parse(text);
  if (mark) indexJson(text, doc, mark);
  return doc;
}
function readLocal(full, codex, lines) {
  const mark = lines?.marker(full, codex);
  const text = readText(full);
  if (!codex) return parseJsonConfig(text, mark);
  const toml = text.replace(/^\uFEFF/, "");
  let doc;
  try {
    doc = parse(toml, { maxDepth: 64, unsafeKeyBehaviour: "throw" });
  } catch {
    inputError("INVALID_TOML");
  }
  if (mark) indexToml(toml, doc, mark);
  return doc;
}
function discoverWorkspaceConfigs(rootDir, onError, lines, comparing = false) {
  const fullRoot = resolveLocalPath(rootDir);
  lines?.relative(fullRoot);
  assertSafeChain(fullRoot, true);
  const found = [];
  const limits = /* @__PURE__ */ new Set();
  let visited = 0;
  function walk(dir, depth) {
    visited++;
    for (const input of Object.values(projectInputs(dir, path2.join))) {
      try {
        assertSafeChain(input.file);
        found.push(input);
      } catch (error) {
        const code = errorCode(error);
        if (code !== "ENOENT" && code !== "ENOTDIR" && (code !== "SYMLINK" || comparing)) onError(error);
      }
    }
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch (error) {
      onError(error);
      return;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (entry.isSymbolicLink() || !entry.isDirectory()) continue;
      if (skippedWalkDirs.has(entry.name)) continue;
      if (depth === MAX_WALK_DEPTH) {
        limits.add("DEPTH_LIMIT");
        break;
      }
      if (visited >= MAX_WALK_DIRS) {
        limits.add("DIRECTORY_LIMIT");
        break;
      }
      const child = path2.join(dir, entry.name);
      try {
        lines?.relative(child);
      } catch (error) {
        onError(error);
        continue;
      }
      walk(child, depth + 1);
    }
  }
  walk(fullRoot, 0);
  return { found, limits };
}

// scanner/src/launch.ts
import path3 from "node:path";

// scanner/src/packages.ts
var retired = /* @__PURE__ */ new Set([
  "@modelcontextprotocol/server-github",
  "@modelcontextprotocol/server-slack",
  "@modelcontextprotocol/server-postgres",
  "@modelcontextprotocol/server-puppeteer",
  "@stripe/mcp",
  "mcp-server-sqlite"
]);
var direct = /* @__PURE__ */ new Set([
  "@modelcontextprotocol/server-github",
  "@modelcontextprotocol/server-slack",
  "@stripe/mcp",
  "mcp-remote",
  "supergateway",
  "@sentry/mcp-server",
  "@supabase/mcp-server-supabase"
]);
var known = /* @__PURE__ */ new Set([
  ...retired,
  ...direct,
  "@notionhq/notion-mcp-server",
  "@modelcontextprotocol/server-filesystem",
  "@modelcontextprotocol/server-memory",
  "mcp-server-git",
  "mcp-server-fetch",
  "@playwright/mcp",
  "firecrawl-mcp",
  "@upstash/context7-mcp"
]);
var binaries = /* @__PURE__ */ new Map([
  ["mcp-server-github", "@modelcontextprotocol/server-github"],
  ["mcp-server-slack", "@modelcontextprotocol/server-slack"],
  ["mcp-server-postgres", "@modelcontextprotocol/server-postgres"],
  ["mcp-server-puppeteer", "@modelcontextprotocol/server-puppeteer"],
  ["mcp-server-playwright", "@playwright/mcp"],
  ["notion-mcp-server", "@notionhq/notion-mcp-server"],
  ["mcp-server-filesystem", "@modelcontextprotocol/server-filesystem"],
  ["mcp-server-memory", "@modelcontextprotocol/server-memory"],
  ["mcp-server-supabase", "@supabase/mcp-server-supabase"],
  ["sentry-mcp", "@sentry/mcp-server"],
  ["context7-mcp", "@upstash/context7-mcp"]
]);

// scanner/src/launch.ts
var basename = (s) => path3.win32.basename(s).replace(/\.(cmd|exe|bat|ps1)$/i, "");
var exact = /^v?\d+\.\d+\.\d+(?:-[\w.-]+)?(?:\+[\w.-]+)?$/;
function specOf(text) {
  const clean = text.replace(/^(?:npm|jsr):/, "");
  const m = /^((?:@[\w.-]+\/)?[\w./-]+?)(?:(?:@|==)([^<>=~!^]+)|[<>=~!^].*)?$/.exec(clean);
  return { name: m?.[1] || "", version: m?.[2] || "" };
}
function packageSpec(text, index, python, version = "", uvShorthand = false) {
  if (python) {
    const request = uvShorthand ? text.replace(/^([a-zA-Z0-9_.-]+)@/, "$1==") : text;
    const m2 = /^([a-zA-Z0-9_.-]+)(?:==([^=]+)|[<>=~!].*)?$/.exec(request);
    if (!m2) return null;
    const name = m2[1].toLowerCase().replace(/[-_.]+/g, "-");
    return { ecosystem: "PyPI", index, name, version: version && text !== m2[1] ? "" : version || m2[2] || "" };
  }
  const m = /^((?:@[\w.-]+\/)?[\w.-]+)(?:@(.+))?$/.exec(text);
  return m ? { ecosystem: "npm", index, name: m[1], version: m[2] || "" } : null;
}
var containerValueFlags = /* @__PURE__ */ new Set([
  "-v",
  "--volume",
  "--mount",
  "-e",
  "--env",
  "--env-file",
  "--network",
  "--net",
  "--name",
  "-w",
  "--workdir",
  "-u",
  "--user",
  "-p",
  "--publish",
  "--entrypoint",
  "--cap-add",
  "--cap-drop",
  "--pid",
  "--ipc",
  "--uts",
  "--security-opt",
  "--label",
  "--add-host",
  "--dns",
  "--platform",
  "--pull",
  "--cpus",
  "--cpu-shares",
  "--memory",
  "-m",
  "--memory-swap",
  "--pids-limit",
  "--shm-size",
  "--ulimit",
  "--tmpfs",
  "--device",
  "--group-add",
  "--hostname",
  "-h",
  "--restart",
  "--runtime",
  "--gpus",
  "--userns",
  "--log-driver",
  "--log-opt",
  "--label-file",
  "-l",
  "--network-alias",
  "--volumes-from",
  "--stop-signal",
  "--stop-timeout"
]);
function parseContainerLaunch(runner, args, start) {
  if (args[start] !== "run") {
    return { name: runner, runner, floating: false, offset: start };
  }
  const containerOptions = [];
  let i = start + 1;
  for (; i < args.length; i++) {
    const a = args[i];
    if (a === "--") {
      i++;
      break;
    }
    if (!a.startsWith("-")) break;
    const index = i;
    const eq = a.indexOf("=");
    const attachedVolume = a.startsWith("-v") && a.length > 2 && eq !== 2;
    const key = attachedVolume ? "-v" : eq === -1 ? a : a.slice(0, eq);
    let value = "";
    if (attachedVolume) value = a.slice(2);
    else if (eq !== -1) value = a.slice(eq + 1);
    else if (containerValueFlags.has(key)) value = args[++i] ?? "";
    if (["--privileged", "--pid", "--cap-add", "--net", "--network", "--mount", "-v", "--volume"].includes(key))
      containerOptions.push({ index, key, value, valueIndex: i });
  }
  const image = args[i] || "";
  const digestPinned = /@sha256:[a-f0-9]{64}$/i.test(image);
  const lastSlash = image.lastIndexOf("/");
  const tagSegment = image.slice(lastSlash + 1);
  const colonIdx = tagSegment.indexOf(":");
  const tag = colonIdx >= 0 ? tagSegment.slice(colonIdx + 1).replace(/@sha256:[a-f0-9]{64}$/i, "") : "";
  const floating = Boolean(image) && !digestPinned && (!tag || tag.toLowerCase() === "latest");
  const baseImage = tagSegment.split(/[:@]/)[0] || runner;
  const mappedName = binaries.get(baseImage) || baseImage;
  return {
    name: mappedName,
    targetIndex: i,
    runner,
    floating,
    offset: i + 1,
    containerOptions
  };
}
var pythonBin = /^(?:python(?:\d+(?:\.\d+)?)?|py)$/;
var shellBins = /* @__PURE__ */ new Set(["sh", "bash", "zsh", "dash", "ksh", "cmd", "powershell", "pwsh"]);
var launchers = /* @__PURE__ */ new Set([
  "npx",
  "npm",
  "pnpm",
  "pnpx",
  "yarn",
  "bunx",
  "bun",
  "node",
  "python",
  "python3",
  "uvx",
  "uv",
  "pipx",
  "docker",
  "podman",
  "deno",
  "go"
]);
function publicRunner(runner) {
  if (!runner) return null;
  if (pythonBin.test(runner)) return "python";
  return launchers.has(runner) || shellBins.has(runner) || runner === "tsx" || runner === "ts-node" ? runner : "custom";
}
var nodeValueFlags = /* @__PURE__ */ new Set([
  "-r",
  "--require",
  "--import",
  "--loader",
  "--experimental-loader",
  "--env-file",
  "--env-file-if-exists",
  "--conditions",
  "-C",
  "--inspect-port",
  "--title"
]);
var denoValueFlags = /* @__PURE__ */ new Set([
  "--config",
  "-c",
  "--import-map",
  "--lock",
  "--cert",
  "--location"
]);
var uvValueFlags = /* @__PURE__ */ new Set([
  "--python",
  "-p",
  "--with",
  "--with-editable",
  "--with-requirements",
  "--project",
  "--directory",
  "--env-file",
  "--package",
  "--group",
  "--extra"
]);
function nodePackage(entry) {
  const parts = entry.replaceAll("\\", "/").split("/");
  const index = parts.lastIndexOf("node_modules");
  if (index === -1) return "";
  const first = parts[index + 1] || "";
  if (first === ".bin") return binaries.get(basename(entry)) || basename(entry);
  return first.startsWith("@") ? first + "/" + parts[index + 2] : first;
}
function scriptLaunch(runner, args, start) {
  let i = start;
  const base = { runner, name: runner, floating: false, offset: start };
  const uv = runner === "uv";
  const node = runner === "node";
  if (uv) i++;
  const python = pythonBin.test(runner);
  while (i < args.length) {
    const flag = args[i];
    if (flag === "--") {
      i++;
      break;
    }
    if (!flag.startsWith("-")) break;
    if ((python || uv) && (flag === "-m" || uv && flag === "--module")) {
      const module = (args[i + 1] || "").replaceAll("_", "-");
      return { ...base, name: module, offset: i + 2 };
    }
    if (python && flag.startsWith("-c") || node && /^(?:-e|-p|--eval|--print)(?:=|$)/.test(flag)) {
      const joined = python ? flag.length > 2 : flag.includes("=");
      const codeIndex = joined ? i : i + 1;
      const code = joined ? flag.slice(python ? 2 : flag.indexOf("=") + 1) : args[codeIndex];
      return { ...base, inlineIndex: code?.trim() ? i : void 0, offset: codeIndex + 1 };
    }
    if (node && flag === "--use-env-proxy") base.useEnvProxy = true;
    if (node && nodeValueFlags.has(flag)) i++;
    if (python && (flag === "-W" || flag === "-X")) i++;
    if (uv && uvValueFlags.has(flag)) i++;
    i++;
  }
  if (uv && pythonBin.test(basename(args[i] || "").toLowerCase()))
    return scriptLaunch("python", args, i + 1);
  const entry = args[i] || "";
  const name = node ? nodePackage(entry) : uv ? basename(entry) : "";
  return { ...base, name: name || runner, scriptIndex: i, targetIndex: i, offset: i + 1 };
}
function unwrapEnv(command, args, configured, host) {
  const context = { command, start: 0, env: configured, host, positions: /* @__PURE__ */ new Map(), commands: [] };
  if (basename(command) !== "env") return context;
  context.env = Object.assign(/* @__PURE__ */ Object.create(null), configured);
  while (basename(context.command) === "env") {
    let i = context.start;
    while (i < args.length && args[i].startsWith("-")) {
      const flag = args[i++];
      if (flag === "--") break;
      if (flag === "-i" || flag === "--ignore-environment" || flag === "-") {
        context.env = /* @__PURE__ */ Object.create(null);
        context.host = {};
        context.positions.clear();
        context.reset = i - 1;
        if (flag === "-") break;
      } else if (flag === "-u" || flag === "--unset" || /^(-u.|--unset=)/.test(flag)) {
        const key = flag === "-u" || flag === "--unset" ? args[i++] : flag.replace(/^(-u|--unset=)/, "");
        if (!key) break;
        context.env[key] = "";
        context.positions.set(key, i - 1);
      } else if (flag === "-C" || flag === "--chdir") {
        i++;
      } else if (!/^(?:-C.|--chdir=)/.test(flag)) {
        return { ...context, unresolved: i - 1 };
      }
    }
    while (i < args.length) {
      const eq = args[i].indexOf("=");
      if (eq <= 0) break;
      const key = args[i].slice(0, eq);
      context.env[key] = args[i].slice(eq + 1);
      context.positions.set(key, i++);
    }
    if (!args[i]) return { ...context, unresolved: context.start - 1 };
    context.commands.push(i);
    context.command = args[i];
    context.start = i + 1;
  }
  return context;
}
function launch(command, args, start) {
  let bin = basename(command);
  if (bin.toLowerCase() === "cmd" && args[start]?.toLowerCase() === "/c" && args[start + 1]) {
    const nextBin = basename(args[start + 1]).toLowerCase();
    if (launchers.has(nextBin)) {
      bin = basename(args[start + 1]);
      start += 2;
    }
  }
  const runner = bin.toLowerCase();
  if (runner === "node" || pythonBin.test(runner) || runner === "uv" && args[start] === "run")
    return scriptLaunch(runner, args, start);
  if (shellBins.has(runner) && runner !== "cmd") {
    const shell = { name: runner, runner, floating: false, offset: start };
    for (let i2 = start; i2 < args.length; i2++) {
      if (!args[i2].startsWith("-")) return { ...shell, scriptIndex: i2 };
      if (/^-(?:[a-z]*c|command)$/i.test(args[i2]))
        return { ...shell, shellCommand: args.slice(i2 + 1).join(" "), shellIndex: i2 + 1 };
    }
    return shell;
  }
  if (runner === "docker" || runner === "podman") {
    return parseContainerLaunch(runner, args, start);
  }
  if (runner === "go" && args[start] === "run") {
    let i2 = start + 1;
    while (i2 < args.length && args[i2].startsWith("-")) i2++;
    const target = args[i2] || "";
    const atIdx = target.lastIndexOf("@");
    const pkg = atIdx > 0 ? target.slice(0, atIdx) : target;
    const ver = atIdx > 0 ? target.slice(atIdx + 1) : "";
    const localTarget = pkg.startsWith(".") || pkg.startsWith("/") || /^[a-z]:[\\/]/i.test(pkg);
    const floating2 = Boolean(pkg) && !localTarget && !exact.test(ver);
    return { name: pkg || "go", runner, version: ver, floating: floating2, offset: i2 + 1, scriptIndex: i2, targetIndex: i2 };
  }
  if (runner === "deno" && (args[start] === "run" || args[start]?.startsWith("-"))) {
    let i2 = args[start] === "run" ? start + 1 : start;
    let denoAllIndex;
    let denoWriteIndex;
    while (i2 < args.length && args[i2].startsWith("-")) {
      const flag = args[i2++];
      if (flag === "--") break;
      if (flag === "-A" || flag === "--allow-all") denoAllIndex = i2 - 1;
      if (flag === "--allow-write") denoWriteIndex = i2 - 1;
      if (denoValueFlags.has(flag)) i2++;
    }
    const target = args[i2] || "";
    const spec = target.startsWith("npm:") ? packageSpec(target.slice(4), i2, false) : null;
    const dynamicDeno = /^(?:npm|jsr):/.test(target) || /^https?:\/\//i.test(target);
    const parsed2 = dynamicDeno && !/^https?:\/\//i.test(target) ? specOf(target) : { name: "", version: "" };
    const floating2 = /^https?:\/\//i.test(target) ? !/@v?\d+\.\d+\.\d+/i.test(target) : dynamicDeno && !exact.test(parsed2.version);
    return {
      name: parsed2.name || "deno",
      runner,
      version: parsed2.version,
      floating: floating2,
      offset: i2 + 1,
      scriptIndex: i2,
      targetIndex: i2,
      denoAllIndex,
      denoWriteIndex,
      packages: spec ? [spec] : []
    };
  }
  const uvTool = runner === "uv" && args[start] === "tool" && args[start + 1] === "run";
  const pipxRun = runner === "pipx" && args[start] === "run";
  const python = runner === "uvx" || uvTool || pipxRun;
  const npmExec = runner === "npm" && args[start] === "exec";
  const pnpmDlx = runner === "pnpm" && args[start] === "dlx";
  const yarnDlx = runner === "yarn" && args[start] === "dlx";
  const bunX = runner === "bun" && args[start] === "x";
  const npm = runner === "npx" || runner === "pnpx" || runner === "bunx" || npmExec || pnpmDlx || yarnDlx || bunX;
  if (!python && !npm) {
    const name = known.has(command) ? command : binaries.get(bin) || bin;
    return { name, runner, floating: false, offset: start };
  }
  if (uvTool) start += 2;
  if (npmExec || pnpmDlx || yarnDlx || bunX || pipxRun) start++;
  let version = "";
  let versionIndex;
  let shellCommand;
  let shellIndex;
  const specs = [];
  const uv = runner === "uvx" || uvTool;
  let i = start;
  for (; i < args.length; i++) {
    const arg = args[i];
    if (!arg.startsWith("-")) break;
    if (arg === "--") {
      i++;
      break;
    }
    const k = arg.split("=")[0];
    const val = () => arg.includes("=") ? arg.slice(k.length + 1) : args[++i] || "";
    if ((runner === "npx" || npmExec) && (k === "-c" || k === "--call")) {
      shellCommand = val();
      shellIndex = i;
    } else if (k === "-p" && (runner === "uvx" || uvTool)) val();
    else if (k === "-p" && npmExec) continue;
    else if (["--from", "--package", "-p", "--spec"].includes(k)) {
      const value = val();
      const request = k === "--from" && uv || k === "--spec" && pipxRun || k === "--package" && npm || k === "-p" && (runner === "npx" || yarnDlx || bunX || runner === "bunx");
      specs.push({ text: value, index: i, request });
    } else if (k === "--version" && python) {
      version = val();
      versionIndex = i;
    } else if ([
      "--with",
      "--with-requirements",
      "--python",
      "--index-url",
      "--registry",
      "--cache",
      "--prefix",
      "--directory",
      "--config-file"
    ].includes(k))
      val();
  }
  const source = specs.length ? specs : args[i] && shellCommand === void 0 ? [{ text: args[i], index: i, request: true }] : [];
  const parsed = source.map(({ text, index }) => ({ ...specOf(text), index }));
  const selected = parsed.find((p) => known.has(p.name)) ?? parsed[0];
  const floating = parsed.find((p) => !exact.test(version || p.version));
  const packages = source.flatMap(({ text, index, request }) => request ? packageSpec(text, versionIndex ?? index, python, uv ? version : "", uv && !specs.length) ?? [] : []);
  return {
    name: selected?.name ?? "",
    packages,
    runner,
    version: version || selected?.version,
    targetIndex: selected?.index,
    floating: Boolean(floating),
    floatingIndex: floating?.index,
    offset: i + 1,
    shellCommand,
    shellIndex
  };
}

// scanner/src/inventory.ts
function transportOf(server, client) {
  const remote = server.url?.trim() || server.serverUrl?.trim() || server.httpUrl?.trim();
  if (server.command?.trim()) return remote ? "unknown" : "stdio";
  if (server.type === "sse") return "sse";
  if (client === "Codex" || server.httpUrl?.trim() || server.type === "http" || server.type === "streamable-http")
    return "http";
  return "remote";
}
function declaredEnabled({ enabled, disabled }) {
  if (disabled === void 0) return typeof enabled === "boolean" ? enabled : null;
  if (typeof disabled !== "boolean" || enabled !== void 0 && enabled !== !disabled) return null;
  return !disabled;
}
function inventoryEntry(server, launch2, location, origin, findingCount) {
  const name = known.has(launch2.name) ? launch2.name : null;
  const version = name && launch2.version && /^v?\d{1,9}\.\d{1,9}\.\d{1,9}$/.test(launch2.version) ? launch2.version : null;
  return {
    location,
    client: origin.client,
    scope: origin.scope,
    transport: transportOf(server, origin.client),
    runner: publicRunner(launch2.runner),
    package: name,
    declaredVersion: version,
    enabled: declaredEnabled(server),
    findingCount
  };
}

// scanner/src/rules.ts
import path4 from "node:path";

// scanner/src/credentials.ts
var MASK = "<redacted>";
var sensitive = /token$|password$|passwd$|secret$|auth(?:orization|_header)?$|credentials?$|private[_-]?key$|api[_-]?key$|access[_-]?key$|(^|_)key$|^DATABASE_URL$|_DSN$|^COOKIE$|^(?:TOKEN|SECRET|PASSWORD|API_KEY)_/i;
var reference = /^(?:\$\{(?:env:|input:|config:)?[\w.-]+\}|\$[\w]+|%[\w]+%)$/;
var secretFlag = /^--(?:key|(?:[\w-]+-)?(?:(?:api|access|private|secret|signing)[-_]?key|token|pat|secret|password|passwd|credential|authorization|bearer))(?:=(.*))?$/i;
var dbPassword = /(?:postgres(?:ql)?|mysql|mariadb|mongodb(?:\+srv)?|rediss?|mssql|sqlserver|amqps?|cockroachdb|clickhouse)(?:\+\w+)?:\/\/[^/@:\s]*:([^/@\s]+)@/i;
var knownTokenLiteral = /(?:^|[\s=:'"])(?:sk-ant-[A-Za-z0-9_-]{12,}|sk-(?:proj|live|test)-[A-Za-z0-9_-]{12,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|xox[baprs]-[A-Za-z0-9-]{12,}|AKIA[0-9A-Z]{16}|ASIA[0-9A-Z]{16}|glpat-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z_-]{35}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})(?:$|[\s'"])/;
function isCredentialReference(value) {
  return reference.test(value.replace(/^(?:Bearer|Basic|Token)\s+/i, ""));
}
function literalHeader(key, value) {
  const v = value.trim();
  return v && !isCredentialReference(v) && (sensitive.test(key) || /^(?:Bearer|Basic|Token)\s+\S/i.test(v) || knownTokenLiteral.test(v));
}
function hasSecretQuery(params) {
  for (const [key, value] of params) {
    if (!value.trim() || isCredentialReference(value.trim())) continue;
    if (knownTokenLiteral.test(value)) return true;
    const name = key.replace(/([a-z0-9])([A-Z])/g, "$1_$2");
    if (/^(?:key|accesstoken|authtoken|clientsecret)$/i.test(name) || /(?:^|[-_.])(?:token|secret|password|passwd|auth|authorization|sig|signature|(?:api|access|private)[_-]?key)$/i.test(name))
      return true;
  }
  return false;
}
function isLoopbackHost(hostname) {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  return h === "localhost" || h === "::1" || /^127(?:\.\d{1,3}){3}$/.test(h);
}
function literalUserInfo(value) {
  if (!value || reference.test(value)) return false;
  try {
    return !reference.test(decodeURIComponent(value));
  } catch {
    return true;
  }
}
function inspectRemoteUrl(rawUrl, field, add) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return;
  }
  const proto = parsed.protocol.toLowerCase();
  if ((proto === "http:" || proto === "ws:") && !isLoopbackHost(parsed.hostname)) {
    add(
      "HIGH",
      "INSECURE_REMOTE_URL",
      field,
      "Unencrypted remote MCP endpoint. Use HTTPS or WSS for non-loopback hosts."
    );
  }
  if (literalUserInfo(parsed.password || parsed.username) || hasSecretQuery(parsed.searchParams)) {
    add(
      "HIGH",
      "REMOTE_SECRET",
      field,
      "Credential embedded in remote endpoint URL. Move authentication to variable-backed headers.",
      { value: MASK }
    );
  }
}
function checkEndpoints(server, codex, add) {
  for (const urlField of ["url", "serverUrl", "httpUrl"]) {
    if (typeof server[urlField] === "string" && server[urlField].trim()) {
      inspectRemoteUrl(server[urlField].trim(), "." + urlField, add);
    }
  }
  if (codex && typeof server.oauthClientSecret === "string" && server.oauthClientSecret.trim() && !reference.test(server.oauthClientSecret.trim())) {
    add(
      "HIGH",
      "REMOTE_SECRET",
      ".oauth.client_secret",
      "OAuth client secret stored in configuration. Keep this file private and out of version control.",
      { value: MASK }
    );
  }
  for (const [hk, hv] of Object.entries(server.headers ?? {})) {
    if (literalHeader(hk, hv)) {
      add(
        "HIGH",
        "REMOTE_SECRET",
        codex ? ".http_headers" : ".headers",
        "Literal credential in remote headers. Reference an environment or input variable instead.",
        { value: MASK },
        hk
      );
      break;
    }
  }
}
function argumentHeader(arg) {
  const header = arg.replace(/^(?:--header=|-H=?)/, "");
  const colon = header.indexOf(":");
  if (colon < 1) return false;
  const name = header.slice(0, colon).trim();
  return /^[\w-]+$/.test(name) && literalHeader(name, header.slice(colon + 1));
}
var passwordQuery = /[?&](?:password|passwd)=([^&\s]+)/i;
var assignment = /^(?:--)?[\w-]*(?:TOKEN|SECRET|PASSWORD|PASSWD|API_KEY|PRIVATE_KEY|ACCESS_KEY)=(.+)/i;
var inlineFlag = /(?:^|\s)--(?:[\w-]+-)?(?:api[-_]?key|token|pat|secret|password)(?:=|\s+(?!-))(\S+)/i;
function checkArguments(command, args, add) {
  const expansion = "A credential reference may expand into process arguments. Use a credential provider outside argv.";
  let lastSecretIndex;
  for (let i = -1; i < args.length; i++) {
    const arg = i === -1 ? command : args[i];
    if (!arg) continue;
    const at = i === -1 ? ".command" : ".args[" + i + "]";
    const url = arg.replace(/^--(?:url|endpoint|server-url|mcp-url|sse-url)=/i, "");
    if (/^(?:https?|wss?):\/\//i.test(url)) {
      inspectRemoteUrl(url, at, add);
      continue;
    }
    const password = (dbPassword.exec(arg) ?? passwordQuery.exec(arg))?.[1];
    if (password) {
      add(
        "HIGH",
        "DB_PASSWORD",
        at,
        literalUserInfo(password) ? "Database password in process arguments. Use a credential provider." : expansion,
        { value: MASK }
      );
      continue;
    }
    const flag = secretFlag.exec(arg);
    const separate = flag && flag[1] === void 0 && i >= 0;
    const candidate = separate ? args[i + 1] : flag?.[1];
    const flagValue = separate && /^--?[\w-]+(?:=|$)/.test(candidate ?? "") ? void 0 : candidate;
    const value = flagValue || assignment.exec(arg)?.[1] || inlineFlag.exec(arg)?.[1];
    if (!value && !argumentHeader(arg) && !knownTokenLiteral.test(arg)) continue;
    const index = separate && flagValue ? i + 1 : i;
    if (index === lastSecretIndex) continue;
    lastSecretIndex = index;
    add(
      "HIGH",
      "ARG_SECRET",
      index === i ? at : ".args[" + index + "]",
      value && isCredentialReference(value.trim()) ? expansion : "A secret argument can appear in process listings. Move it out of argv.",
      { value: MASK }
    );
  }
}
function checkEnvironment(configured, env, args, command, add) {
  const vars = Object.keys(configured).filter((k) => sensitive.test(k) && configured[k].trim());
  if (vars.length) {
    const values = /* @__PURE__ */ new Set([...Object.values(configured), ...Object.values(env), ...args, command]);
    const keys = vars.map(
      (k) => !values.has(k) && /^[a-zA-Z_][a-zA-Z_0-9]{0,63}$/.test(k) ? k : MASK
    );
    const literalCount = vars.filter((k) => !isCredentialReference(configured[k].trim())).length;
    add("INFO", "ENV_CREDENTIALS", ".env", "Review credential lifetime and storage.", {
      count: keys.length,
      keys,
      literalCount,
      value: MASK
    }, vars[0]);
  }
}

// scanner/src/rules.ts
function normalizePosixPath(input) {
  return path4.posix.normalize(input.replaceAll("\\", "/")).replace(/\/+$/, "");
}
function hostPathForRules(input) {
  return normalizePosixPath(input).toLowerCase().replace(/^\/private(?=\/(?:etc|tmp|var)(?:\/|$))/, "");
}
function broadDirectory(value, home) {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (/^\/+$/.test(trimmed) || /^[a-z]:[\\/]*$/i.test(trimmed)) return true;
  const v = normalizePosixPath(trimmed);
  return v === "" || v === "/" || /^[a-z]:$/i.test(v) || /^(~|\$HOME|\$\{(?:env:)?(?:HOME|USERPROFILE|userHome)\}|%USERPROFILE%|\$env:USERPROFILE)$/i.test(
    v
  ) || home && (process.platform === "win32" ? v.toLowerCase() === normalizePosixPath(home).toLowerCase() : v === normalizePosixPath(home));
}
function sensitiveHostPath(value, home) {
  const trimmed = value.trim();
  if (!trimmed || trimmed.startsWith("-") || /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) return false;
  const lower = hostPathForRules(trimmed);
  if (
    // A grant to an entire system tree is broader than a project below it.
    /^\/(?:private|var|var\/db)$/.test(lower) || /^\/(?:etc|root|var\/run\/docker\.sock)(?:\/|$)/.test(lower) || /^[a-z]:\/windows\/system32(?:\/|$)/.test(lower) || /(?:^|\/)\.(?:ssh|aws|gnupg|kube)(?:\/|$)/.test(lower) || /(?:^|\/)\.config\/gcloud(?:\/|$)/.test(lower) || /(?:^|\/)\.azure(?:\/|$)/.test(lower)
  ) {
    return true;
  }
  if (home) {
    const h = hostPathForRules(home);
    for (const sub of [".ssh", ".aws", ".gnupg", ".kube", ".config/gcloud", ".azure"]) {
      if (lower === h + "/" + sub || lower.startsWith(h + "/" + sub + "/")) return true;
    }
  }
  return false;
}
function isTempOrDownloadsPath(value, home) {
  const trimmed = value.trim();
  if (!trimmed || /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) return false;
  const lower = hostPathForRules(trimmed);
  if (/^(?:\/(?:tmp|var\/tmp|dev\/shm)|%temp%)\//.test(lower) || /(?:^|\/)appdata\/local\/temp\//.test(lower) || /^(?:~|\$home|%userprofile%)\/downloads\//.test(lower)) {
    return true;
  }
  if (home) {
    const dl = hostPathForRules(home) + "/downloads/";
    if (lower.startsWith(dl)) return true;
  }
  return false;
}
function optionValue(args, opt) {
  const i = args.findIndex((s) => s === "--" || s === opt || s.startsWith(opt + "="));
  if (i < 0 || args[i] === "--") return "";
  const val = args[i] === opt ? args[i + 1] : args[i].slice(opt.length + 1);
  return val && !val.startsWith("-") ? val.trim() : "";
}
var scopeEnvKey = /^(?:ALLOWED_(?:DIRECTORIES|PATHS|ROOTS)|ROOT_(?:DIR|PATH)|WORKSPACE(?:_DIR|_ROOT)?|BASE_DIR)$/i;
function splitScopePaths(value) {
  const paths = [];
  let start = 0;
  for (let i = 0; i < value.length; i++) {
    if (!",;:".includes(value[i])) continue;
    const part = value.slice(start, i).trim();
    if (value[i] === ":" && (/^[a-z]$/i.test(part) && /[\\/]/.test(value[i + 1] || "") || /^\$\{?env$/i.test(part))) continue;
    paths.push(part);
    start = i + 1;
  }
  paths.push(value.slice(start).trim());
  return paths.filter(Boolean);
}
var destructiveToolName = /(?:^|[_.:/-])(?:run|exec|execute|shell|bash|sh|cmd|powershell|pwsh|write|edit|delete|remove|drop|sql|query|eval|evaluate|unsafe)(?:$|[_.:/-])/i;
function containerAccess(key, value) {
  if (key === "--privileged" && /^(?:true|1|t)?$/i.test(value)) return "privileged";
  if (key === "--pid" && value.toLowerCase() === "host") return "host-pid";
  if (key === "--cap-add" && /^(?:all|(?:cap_)?sys_admin)$/i.test(value)) return "admin";
  if ((key === "--net" || key === "--network") && value.toLowerCase() === "host") return "host-network";
  return null;
}
function inspectShellAndContainer(command, args, launchInfo, context, home, add) {
  const { runner, scriptIndex, shellCommand, inlineIndex } = launchInfo;
  if (isTempOrDownloadsPath(command, home)) {
    add(
      "HIGH",
      "TEMP_EXECUTABLE",
      ".command",
      "Executable resides in a temporary or Downloads directory. Move verified binaries to a protected path."
    );
  }
  if (scriptIndex !== void 0 && args[scriptIndex] && isTempOrDownloadsPath(args[scriptIndex], home)) {
    add(
      "HIGH",
      "TEMP_EXECUTABLE",
      ".args[" + scriptIndex + "]",
      "Script resides in a temporary or Downloads directory. Use a protected, versioned path."
    );
  }
  for (const index of context.commands) {
    if (!isTempOrDownloadsPath(args[index], home)) continue;
    add(
      "HIGH",
      "TEMP_EXECUTABLE",
      ".args[" + index + "]",
      "The wrapped executable runs from a temporary or Downloads directory."
    );
  }
  if (inlineIndex !== void 0) {
    add(
      "WARN",
      "INLINE_CODE",
      ".args[" + inlineIndex + "]",
      "The interpreter runs inline code. Review the code and the permissions it inherits."
    );
  }
  const cmdIndex = runner === "cmd" ? args.findIndex((a) => a.toLowerCase() === "/c") : -1;
  if (shellCommand !== void 0 || cmdIndex !== -1) {
    const script = shellCommand ?? args.slice(cmdIndex + 1).join(" ");
    if (/(?:curl|wget|iwr|invoke-webrequest|invoke-restmethod)\b[\s\S]*(?:\|\s*(?:ba|z|da|k)?sh\b|\|\s*(?:iex|invoke-expression)\b)/i.test(
      script
    ) || /eval\s+["']?\$\(\s*(?:curl|wget)\b/i.test(script)) {
      add(
        "HIGH",
        "REMOTE_CODE_PIPE",
        ".args",
        "Shell command pipes downloaded content directly into an interpreter.",
        void 0,
        launchInfo.shellIndex ?? cmdIndex + 1
      );
    } else {
      add(
        "WARN",
        "SHELL_WRAPPER",
        ".args",
        "Inline shell wrapper obscures the executed binary and arguments. Invoke the server directly.",
        void 0,
        launchInfo.shellIndex ?? cmdIndex + 1
      );
    }
  }
  for (const { index, key, value, valueIndex } of launchInfo.containerOptions ?? []) {
    const access = containerAccess(key, value);
    if (access && access !== "host-network") {
      add(
        "HIGH",
        "DOCKER_PRIVILEGED",
        ".args[" + index + "]",
        "A privileged container option weakens isolation. Remove host privileges and grant only required capabilities."
      );
    } else if (access === "host-network") {
      add(
        "WARN",
        "DOCKER_HOST_NET",
        ".args[" + index + "]",
        "The container shares the host network. Use an isolated network if possible."
      );
    } else if (key === "--mount" || key === "--volume" || key === "-v") {
      const source = mountSource(key, value);
      if (broadDirectory(source, home) || /[\\/]/.test(source) && (/(?:^|[\\/])docker\.sock$/i.test(source) || sensitiveHostPath(source, home))) {
        add(
          "HIGH",
          "DOCKER_PRIVILEGED",
          ".args[" + valueIndex + "]",
          "A bind mount exposes a sensitive host path. Mount only a dedicated project directory."
        );
      }
    }
  }
}
function mountSource(key, spec) {
  if (key === "--mount") {
    const type = /(?:^|,)\s*type=([^,]+)/i.exec(spec)?.[1].trim().toLowerCase();
    if (type && type !== "bind") return "";
    return /(?:^|,)\s*(?:source|src)=([^,]+)/i.exec(spec)?.[1].trim() ?? "";
  }
  const prefix = /^(?:[a-z]:(?=[\\/])|\$\{?env:)/i.exec(spec)?.[0] ?? "";
  const separator = spec.indexOf(":", prefix.length);
  return separator < 0 ? "" : spec.slice(0, separator);
}
function checkServer(server, location, inherited, home, findings, options, locate) {
  const configured = server.env || {};
  const args = server.args || [];
  const command = server.command || "";
  const context = unwrapEnv(command, args, configured, inherited);
  const { start, env, host, positions, unresolved } = context;
  const envLocation = (...keys) => {
    const key = keys.find((k) => k !== void 0 && positions.has(k));
    const index = key === void 0 ? context.reset : positions.get(key);
    return index === void 0 ? ".env" : ".args[" + index + "]";
  };
  const launchInfo = command && unresolved === void 0 ? launch(context.command, args, start) : { name: "", runner: "", floating: false, offset: 0 };
  const { name, runner, floating, offset } = launchInfo;
  const toolArgs = args.slice(offset);
  const add = (severity, rule, field, message, details = {}, member) => {
    const target = launchInfo.targetIndex;
    const index = rule === "UNPINNED" ? launchInfo.floatingIndex ?? target : target;
    const source = field || (index === void 0 ? ".command" : ".args");
    findings.push({
      severity,
      rule,
      location: location + field,
      ...locate && { point: locate(source, member ?? (source === ".args" ? index : void 0)) },
      ...known.has(name) ? { package: name } : {},
      message,
      ...details
    });
  };
  if (unresolved !== void 0) {
    add(
      "WARN",
      "ENV_WRAPPER",
      unresolved < 0 ? ".command" : ".args[" + unresolved + "]",
      "Could not identify the command inside env. Review the launch arguments directly."
    );
  }
  if (retired.has(name))
    add("HIGH", "RETIRED", "", "Archived or retired package. Review a supported replacement.");
  if (name === "@notionhq/notion-mcp-server")
    add("WARN", "UNMAINTAINED", "", "Local Notion support ended. Review the hosted alternative.");
  checkEndpoints(server, options.origin?.client === "Codex", add);
  if (command) {
    inspectShellAndContainer(command, args, launchInfo, context, home, add);
  }
  checkArguments(command, args, add);
  const unsafeScope = (value) => broadDirectory(value, home) || sensitiveHostPath(value, home) || env.HOME && (broadDirectory(value, env.HOME) || sensitiveHostPath(value, env.HOME));
  if (runner !== "docker" && runner !== "podman") {
    toolArgs.forEach((arg, i) => {
      const a = arg.replace(/^--?[\w.-]+=/, "");
      if (!a || a.startsWith("-") || /^[a-z][a-z0-9+.-]*:\/\//i.test(a)) return;
      if (unsafeScope(a)) {
        add(
          "HIGH",
          "FILESYSTEM_SCOPE",
          ".args[" + (offset + i) + "]",
          "A root, home, system or credential path is in scope. Limit access to a dedicated project folder."
        );
      }
    });
  }
  for (const [ek, ev] of Object.entries(env)) {
    if (!scopeEnvKey.test(ek) || !ev.trim()) continue;
    const parts = splitScopePaths(ev);
    if (parts.some(unsafeScope)) {
      add(
        "HIGH",
        "FILESYSTEM_SCOPE",
        envLocation(ek),
        "Directory scope includes a root, home, system or credential path. Restrict the variable to project paths.",
        void 0,
        ek
      );
      break;
    }
  }
  const unrestrictedGit = name === "mcp-server-git" && !optionValue(toolArgs, "--repository") && !optionValue(toolArgs, "-r");
  if (unrestrictedGit)
    add("HIGH", "GIT_SCOPE", ".args", "Set --repository to the intended checkout.");
  if (name === "@playwright/mcp") {
    add(
      "WARN",
      "BROWSER_SCOPE",
      ".args",
      "Review exposed browser tools and plaintext snapshots. Confirm profile isolation and access controls."
    );
  }
  if (name === "@modelcontextprotocol/server-memory" && !(env.MEMORY_FILE_PATH ?? host.MEMORY_FILE_PATH)?.trim())
    add(
      "HIGH",
      "MEMORY_PATH",
      envLocation("MEMORY_FILE_PATH"),
      "Choose a private MEMORY_FILE_PATH. The tested default stored plaintext in the package directory."
    );
  const tlsIndex = args.findIndex((a) => a === "--insecure" || a === "--no-check-certificate");
  const tlsKey = ["NODE_TLS_REJECT_UNAUTHORIZED", "PYTHONHTTPSVERIFY", "GIT_SSL_NO_VERIFY"].find(
    (key) => key === "GIT_SSL_NO_VERIFY" ? /^(?:1|true)$/i.test(env[key] || "") : env[key] === "0"
  );
  if (tlsKey || tlsIndex !== -1) {
    add(
      "HIGH",
      "TLS_DISABLED",
      tlsKey ? envLocation(tlsKey) : ".args[" + tlsIndex + "]",
      "A setting disables TLS verification. Remove the override and configure trusted certificates.",
      void 0,
      tlsKey
    );
  }
  let unrestricted = launchInfo.denoAllIndex ?? -1;
  let broad = launchInfo.denoWriteIndex ?? -1;
  const capabilities = [];
  args.forEach((arg, i) => {
    const flag = arg.toLowerCase();
    if (i === launchInfo.denoAllIndex || ["--dangerously-skip-permissions", "--no-sandbox", "--unsafe"].includes(flag)) {
      if (unrestricted < 0) unrestricted = i;
    } else if (i === launchInfo.denoWriteIndex || flag === "--allow-private-ips" || runner !== "deno" && flag === "--allow-write") {
      if (broad < 0) broad = i;
    } else return;
    if (options.observe) capabilities.push(i);
  });
  if (unrestricted !== -1 || broad !== -1) {
    add(
      unrestricted !== -1 ? "HIGH" : "WARN",
      "UNSAFE_CAPABILITY",
      ".args[" + (unrestricted !== -1 ? unrestricted : broad) + "]",
      unrestricted !== -1 ? "Unrestricted runtime permission or sandbox override. Restore isolation and grant only required access." : "Broad network or write capability. Restrict access to the required destinations or directories."
    );
  }
  for (const field of ["autoApprove", "alwaysAllow"]) {
    const list = server[field];
    if (!Array.isArray(list)) continue;
    const names2 = list.filter((item) => typeof item === "string" && Boolean(item.trim()));
    if (!names2.length) continue;
    const risky = names2.find((name2) => {
      const words = name2.trim().replace(/([a-z0-9])([A-Z])/g, "$1_$2");
      return words === "*" || destructiveToolName.test(words);
    });
    add(
      risky ? "HIGH" : "WARN",
      "AUTO_APPROVE",
      "." + field,
      risky ? "Automatic approval covers a wildcard or a potentially destructive tool. Require confirmation." : "A tool list bypasses interactive confirmation. Review each entry and remove unnecessary approvals.",
      void 0,
      list.indexOf(risky ?? names2[0])
    );
  }
  const proxyKeys = ["HTTP_PROXY", "HTTPS_PROXY", "http_proxy", "https_proxy"];
  const proxy = proxyKeys.find((k) => (env[k] ?? host[k])?.trim());
  const wildcardNoProxy = ["NO_PROXY", "no_proxy"].find((k) => (env[k] ?? host[k])?.trim() === "*");
  const nodeEnabled = (env.NODE_USE_ENV_PROXY ?? host.NODE_USE_ENV_PROXY) === "1" || (env.NODE_OPTIONS ?? host.NODE_OPTIONS ?? "").split(/\s+/).includes("--use-env-proxy") || launchInfo.useEnvProxy;
  const bridgeEnabled = (name === "mcp-remote" || name === "supergateway") && toolArgs.includes("--enable-proxy");
  const nodeLauncher = [
    "node",
    "npm",
    "npx",
    "pnpm",
    "pnpx",
    "yarn",
    "bunx",
    "bun",
    "tsx",
    "ts-node"
  ].includes(runner);
  const unknownNode = !known.has(name) && nodeLauncher;
  if (wildcardNoProxy) {
    add("WARN", "PROXY_REVIEW", envLocation(wildcardNoProxy), "NO_PROXY=* disables proxy routing for all destinations.", void 0, wildcardNoProxy);
  } else if (options.requireProxy && !proxy && (direct.has(name) || unknownNode)) {
    add("WARN", "PROXY_REVIEW", envLocation(...proxyKeys), "No HTTP_PROXY or HTTPS_PROXY found. Check the launch environment.");
  } else if ((direct.has(name) || proxy && unknownNode) && !nodeEnabled && !bridgeEnabled) {
    add(
      "WARN",
      "PROXY_REVIEW",
      envLocation("NODE_USE_ENV_PROXY", "NODE_OPTIONS", proxy),
      proxy ? "Proxy variables found. Verify routing and Node support for NODE_USE_ENV_PROXY=1." : "No proxy opt-in found. If a proxy is required, check the actual Node launch environment.",
      void 0,
      proxy
    );
  }
  if (floating) add("WARN", "UNPINNED", ".args", "Pin the runner package or image to an exact version.");
  if (name === "mcp-server-fetch" && !toolArgs.includes("--no-readability-js"))
    add(
      "WARN",
      "RUNTIME_INSTALL",
      ".args",
      "HTML parsing may launch npm install. Review --no-readability-js."
    );
  checkEnvironment(configured, env, args, command, add);
  return { launch: launchInfo, context, capabilities, unrestrictedGit };
}

// scanner/src/baseline.ts
var maxServers = 1e4;
var maxGrants = 3e4;
var sorted = (items) => [...new Set(items)].sort();
var digest = (...parts) => createHash("sha256").update(JSON.stringify(parts)).digest("hex");
var isDigest = (value) => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
function newBaseline(scope) {
  return { baselineVersion: 1, scope, salt: randomBytes(16).toString("hex"), servers: [] };
}
function parseBaseline(doc, scope) {
  if (!isMap(doc) || Object.keys(doc).length !== 4 || doc.baselineVersion !== 1 || doc.scope !== scope || typeof doc.salt !== "string" || !/^[a-f0-9]{32}$/.test(doc.salt) || !Array.isArray(doc.servers))
    inputError("INVALID_BASELINE");
  if (doc.servers.length > maxServers) inputError("COMPARISON_LIMIT");
  let grants = 0;
  function list(values) {
    if (!Array.isArray(values) || !values.every(isDigest) || new Set(values).size !== values.length)
      inputError("INVALID_BASELINE");
    grants += values.length;
    if (grants > maxGrants) inputError("COMPARISON_LIMIT");
    return values.sort();
  }
  const servers = doc.servers.map((s) => {
    if (!isMap(s) || Object.keys(s).length !== 8 || !(s.target === null || isDigest(s.target)) || typeof s.enabled !== "boolean" || typeof s.restricted !== "boolean") inputError("INVALID_BASELINE");
    return {
      target: s.target,
      enabled: s.enabled,
      approvals: list(s.approvals),
      restricted: s.restricted,
      tools: list(s.tools),
      forwarded: list(s.forwarded),
      roots: list(s.roots),
      capabilities: list(s.capabilities)
    };
  });
  return { baselineVersion: 1, scope, salt: doc.salt, servers };
}
function serialize(baseline, current) {
  const text = JSON.stringify({ ...baseline, servers: current.map((c) => c.state) });
  if (Buffer.byteLength(text) + 1 > MAX_BYTES) inputError("COMPARISON_LIMIT");
  return text;
}
function endpoint(value) {
  try {
    const { protocol, host, pathname } = new URL(value);
    if (host && (protocol === "http:" || protocol === "https:")) return [protocol, host, pathname];
  } catch {
  }
  return null;
}
function identity({ server, launch: launch2, context }) {
  const urls = [server.url, server.serverUrl, server.httpUrl].filter((v) => Boolean(v?.trim()));
  if (urls.length) return !server.command && urls.length === 1 ? endpoint(urls[0]) : null;
  const { runner, packages, scriptIndex, targetIndex, name } = launch2;
  if (context.unresolved !== void 0 || launch2.inlineIndex !== void 0 || launch2.shellCommand !== void 0 || runner === "cmd") return null;
  const args = server.args ?? [];
  const base = ["local", context.command, runner];
  if (launch2.containerOptions) {
    const image = args[targetIndex]?.split("@")[0].replace(/:[^/]*$/, "");
    return image ? [...base, "image", image] : null;
  }
  if (runner === "docker" || runner === "podman") return null;
  const bridge = name === "mcp-remote" ? endpoint(args[launch2.offset] ?? "") : void 0;
  if (bridge === null) return null;
  if (packages?.length) {
    const requests = sorted(packages.map((p) => p.ecosystem + ":" + p.name));
    const binary = targetIndex !== launch2.offset - 1 ? args[launch2.offset - 1] : void 0;
    return [...base, "package", requests, binary, bridge];
  }
  if (scriptIndex !== void 0) {
    const script = args[scriptIndex];
    if (!script) return null;
    if (/^https?:\/\//i.test(script)) {
      const url = endpoint(script);
      return url && [...base, "remote script", url];
    }
    return [...base, "script", script];
  }
  if (packages) return null;
  return [...base, "command", name, bridge];
}
function names(value) {
  if (value === void 0) return [];
  if (!Array.isArray(value) || !value.every((v) => typeof v === "string" && v.trim()))
    inputError("INVALID_PERMISSIONS");
  return value;
}
var Capture = class {
  constructor(baseline) {
    this.baseline = baseline;
  }
  baseline;
  current = [];
  grants = 0;
  ancestors = 0;
  record(entry, relative) {
    if (this.current.length >= maxServers || (entry.project?.length ?? 0) > 4096) inputError("COMPARISON_LIMIT");
    const { server, origin, raw, launch: launch2, context, locate, location } = entry;
    const { salt } = this.baseline;
    const points = /* @__PURE__ */ new Map();
    const ancestors = /* @__PURE__ */ new Map();
    function mark(key, point) {
      if (point) points.set(key, point);
      else if (locate) inputError("UNKNOWN_LOCATION");
    }
    const grant = (kind, value, point) => {
      if (++this.grants > maxGrants) inputError("COMPARISON_LIMIT");
      const id = digest(salt, kind, value);
      mark(id, point);
      return id;
    };
    const target = identity(entry);
    const enabled = declaredEnabled(server);
    if (enabled === null && (server.enabled !== void 0 || server.disabled !== void 0))
      inputError("INVALID_PERMISSIONS");
    const endpointField = server.command ? ".command" : server.url ? ".url" : server.httpUrl ? ".httpUrl" : ".serverUrl";
    mark("server", locate?.(endpointField));
    mark("ENABLEMENT", locate?.(server.disabled === void 0 ? ".enabled" : ".disabled"));
    const approvals = ["autoApprove", "alwaysAllow"].flatMap((field) => names(server[field]).map((name, i) => grant("AUTO_APPROVE", name, locate?.("." + field, i))));
    const codex = origin.client === "Codex";
    const restricted = codex && raw.enabled_tools !== void 0;
    const tools = (field) => names(raw[field]).map((v, i) => grant("CODEX_TOOLS", v, locate?.("." + field, i)));
    const denied = new Set(codex ? tools("disabled_tools") : []);
    const allowed = restricted ? tools("enabled_tools").filter((id) => !denied.has(id)) : [];
    mark("CODEX_TOOLS", locate?.(".disabled_tools"));
    const forwarded = [];
    if (codex && Array.isArray(raw.env_vars)) {
      raw.env_vars.forEach((value, i) => {
        const variable = typeof value === "string" ? ["local", value] : [value.source, value.name];
        forwarded.push(grant("FORWARDED_ENV", variable, locate?.(".env_vars", i)));
      });
    }
    const roots = [];
    const directory = (value, point, mode = "scope") => {
      if (!value) return;
      if (value.length > 4096) inputError("COMPARISON_LIMIT");
      const drive = /^[a-z]:(?=[\\/])/i.test(value) ? value.slice(0, 2).toUpperCase() : "";
      const root = drive + normalizePosixPath(value.slice(drive.length)) || "/";
      const key = grant("DIRECTORY", [mode, root], point);
      roots.push(key);
      const parents = [];
      for (let p = root; p !== ".." && path5.posix.dirname(p) !== p; ) {
        if (p === drive || !p.includes("/") && /^[~$%]/.test(p)) break;
        if (parents.length >= 64 || ++this.ancestors > 1e5) inputError("COMPARISON_LIMIT");
        p = path5.posix.dirname(p);
        parents.push(digest(salt, "DIRECTORY", [mode, p]));
      }
      ancestors.set(key, parents);
    };
    if (launch2.name === "@modelcontextprotocol/server-filesystem" && !launch2.containerOptions) {
      server.args?.forEach((arg, i) => {
        if (i >= launch2.offset && (!arg.startsWith("-") || arg.startsWith("--dir=")))
          directory(arg.replace(/^--dir=/, ""), locate?.(".args", i));
      });
    }
    for (const [key, value] of Object.entries(context.env)) {
      if (!scopeEnvKey.test(key)) continue;
      const index = context.positions.get(key);
      const point = index === void 0 ? locate?.(".env", key) : locate?.(".args", index);
      for (const root of splitScopePaths(value)) directory(root, point);
    }
    const capabilities = [];
    for (const { key, value, valueIndex } of launch2.containerOptions ?? []) {
      const point = locate?.(".args", valueIndex);
      const access = containerAccess(key, value);
      if (key === "--cap-add") capabilities.push(grant("CAPABILITY", ["cap", value.toUpperCase().replace(/^CAP_/, "")], point));
      else if (access) capabilities.push(grant("CAPABILITY", access, point));
      if (["-v", "--volume", "--mount"].includes(key)) {
        const source = mountSource(key, value);
        directory(source, point, "mount-read");
        const readonly = key === "--mount" ? /(?:^|,)(?:readonly|ro)(?:=true)?(?:,|$)/i.test(value) : /(?:^|,)ro(?:,|$)/.test(value.split(":").at(-1));
        if (!readonly) directory(source, point, "mount-write");
      }
    }
    if (entry.unrestrictedGit) capabilities.push(grant("CAPABILITY", "unrestricted-git", locate?.(".args")));
    for (const i of entry.capabilities) {
      const flag = i === launch2.denoAllIndex ? "--allow-all" : server.args[i].toLowerCase();
      capabilities.push(grant("CAPABILITY", flag, locate?.(".args", i)));
    }
    const state = {
      target: target && digest(salt, "target", relative, origin.client, origin.scope, entry.container, entry.project, target),
      enabled: enabled !== false,
      approvals: sorted(approvals),
      restricted,
      tools: restricted ? sorted(allowed) : sorted([...denied]),
      forwarded: sorted(forwarded),
      roots: sorted(roots),
      capabilities: sorted(capabilities)
    };
    this.current.push({ state, location, ancestors, points });
  }
};

// scanner/src/comparison.ts
var messages = {
  NEW_SERVER: "New server target or additional instance. Review its source and permissions.",
  PERMISSION_EXPANSION: "Declared access has increased. Confirm the additional permissions are required.",
  AMBIGUOUS_SERVER: "Cannot safely match this launch. Review duplicate targets or use an explicit entry point."
};
function parsePolicy(doc) {
  if (!isMap(doc) || doc.policyVersion !== 1 || Object.keys(doc).some((k) => !["policyVersion", "rules", "exceptions"].includes(k))) inputError("INVALID_POLICY");
  const { rules = {}, exceptions = [] } = doc;
  if (!isMap(rules) || !Array.isArray(exceptions) || exceptions.length > 1e3) inputError("INVALID_POLICY");
  const policy = { rules: {}, exceptions: /* @__PURE__ */ new Map() };
  for (const [key, value] of Object.entries(rules)) {
    if (!Object.hasOwn(messages, key) || value !== "HIGH" && value !== "WARN") inputError("INVALID_POLICY");
    policy.rules[key] = value;
  }
  const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  exceptions.forEach((entry, i) => {
    if (!isMap(entry) || Object.keys(entry).length !== 4) inputError("INVALID_POLICY");
    const { rule, changeId, expires, reason } = entry;
    if (rule !== "NEW_SERVER" && rule !== "PERMISSION_EXPANSION" || !isDigest(changeId) || policy.exceptions.has(changeId) || typeof reason !== "string" || !reason.trim() || reason.length > 1024 || [...reason].length > 512 || typeof expires !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(expires) || !Number.isFinite(Date.parse(expires)) || new Date(expires).toISOString().slice(0, 10) !== expires) inputError("INVALID_POLICY");
    policy.exceptions.set(changeId, { index: i + 1, rule, expires, status: today >= expires ? "EXPIRED" : "UNUSED" });
  });
  return policy;
}
function incomplete() {
  return {
    status: "INCOMPLETE",
    added: 0,
    removed: 0,
    expanded: 0,
    ambiguous: 0,
    exceptionsApplied: 0,
    exceptionsExpired: 0,
    changes: [],
    exceptions: []
  };
}
function expansions(previous, { state, ancestors }, salt) {
  const changes = /* @__PURE__ */ new Map();
  if (!previous.enabled && state.enabled) changes.set("ENABLEMENT", "ENABLEMENT");
  function added(kind, before, after) {
    const old = new Set(before);
    const item = after.find((k) => !old.has(k) && !ancestors.get(k)?.some((p) => old.has(p)));
    if (item) changes.set(kind, item);
  }
  if (!previous.approvals.includes(digest(salt, "AUTO_APPROVE", "*")))
    added("AUTO_APPROVE", previous.approvals, state.approvals);
  added("FORWARDED_ENV", previous.forwarded, state.forwarded);
  added("DIRECTORY", previous.roots, state.roots);
  added("CAPABILITY", previous.capabilities, state.capabilities);
  if (previous.restricted && state.restricted) added("CODEX_TOOLS", previous.tools, state.tools);
  else if (previous.restricted) changes.set("CODEX_TOOLS", "CODEX_TOOLS");
  else if (!state.restricted) {
    const denied = new Set(state.tools);
    if (previous.tools.some((k) => !denied.has(k))) changes.set("CODEX_TOOLS", "CODEX_TOOLS");
  } else {
    const denied = new Set(previous.tools);
    const allowed = state.tools.find((k) => denied.has(k));
    if (allowed) changes.set("CODEX_TOOLS", allowed);
  }
  return changes;
}
function compare(scan, baseline, current, policy) {
  const exceptions = [...policy.exceptions.values()];
  const result = {
    ...incomplete(),
    status: "COMPARED",
    exceptions,
    exceptionsExpired: exceptions.filter((e) => e.status === "EXPIRED").length
  };
  const inventory = new Map(scan.inventory?.map((item) => [item.location, item]));
  const occurrences = /* @__PURE__ */ new Map();
  function report(rule, item, previous, grants = /* @__PURE__ */ new Map()) {
    const { location, state, points } = item;
    const change = { rule, location, permissions: [...grants.keys()] };
    result.changes.push(change);
    if (rule === "AMBIGUOUS_SERVER") result.ambiguous++;
    else {
      if (rule === "NEW_SERVER") result.added++;
      else result.expanded++;
      const key = digest(baseline.salt, rule, previous, state);
      const ordinal = (occurrences.get(key) ?? 0) + 1;
      occurrences.set(key, ordinal);
      change.changeId = digest(key, ordinal);
      const exception = policy.exceptions.get(change.changeId);
      if (exception?.rule === rule && exception.status === "UNUSED") {
        change.exception = exception.index;
        exception.status = "APPLIED";
        result.exceptionsApplied++;
        return;
      }
    }
    const severity = policy.rules[rule] ?? "WARN";
    const point = points.get(grants.values().next().value ?? "server") ?? points.get("server");
    const finding = { severity, rule, location, message: messages[rule], ...point && { point } };
    scan.findings.push(finding);
    scan.counts[severity]++;
    const entry = inventory.get(location);
    if (entry) entry.findingCount++;
  }
  const groups = /* @__PURE__ */ new Map();
  function group(target) {
    let row = groups.get(target);
    if (!row) {
      row = { profiles: /* @__PURE__ */ new Map(), unmatched: [] };
      groups.set(target, row);
    }
    return row;
  }
  baseline.servers.forEach((state, index) => {
    if (!state.target) return;
    const { profiles } = group(state.target);
    const key = digest(state);
    if (!profiles.has(key)) profiles.set(key, []);
    profiles.get(key).push({ state, index });
  });
  for (const item of current) {
    if (!item.state.target) {
      report("AMBIGUOUS_SERVER", item);
      continue;
    }
    const { profiles, unmatched } = group(item.state.target);
    if (!profiles.get(digest(item.state))?.pop()) unmatched.push(item);
  }
  for (const { profiles, unmatched } of groups.values()) {
    const prior = [...profiles.values()].flat();
    if (!prior.length) {
      for (const item of unmatched) report("NEW_SERVER", item);
    } else if (!unmatched.length) {
      for (const { index } of prior) {
        result.removed++;
        result.changes.push({ rule: "SERVER_REMOVED", location: "Baseline #" + (index + 1), permissions: [] });
      }
    } else if (prior.length === 1 && unmatched.length === 1) {
      const before = prior[0].state;
      const grants = expansions(before, unmatched[0], baseline.salt);
      if (grants.size) report("PERMISSION_EXPANSION", unmatched[0], before, grants);
    } else {
      for (const item of unmatched) report("AMBIGUOUS_SERVER", item);
    }
  }
  return result;
}

// scanner/src/supply-chain.ts
import { createHash as createHash2 } from "node:crypto";

// scanner/src/advisories.json
var advisories_default = {
  source: "github/advisory-database",
  revision: "b68ccbd9838c45d3be058a589fb7fd088d3e9ae4",
  asOf: "2026-12-17",
  expires: "2027-03-17",
  advisories: [
    { id: "GHSA-5cgr-j3jf-jw3v", cve: "CVE-2025-68143", ecosystem: "PyPI", name: "mcp-server-git", severity: "MODERATE", ranges: [{ introduced: "0", fixed: "2025.9.25" }] },
    { id: "GHSA-6fg3-hvw7-2fwq", cve: "CVE-2025-9611", ecosystem: "npm", name: "@playwright/mcp", severity: "HIGH", ranges: [{ introduced: "0", fixed: "0.0.40" }] },
    { id: "GHSA-6xpm-ggf7-wc3p", cve: "CVE-2025-6514", ecosystem: "npm", name: "mcp-remote", severity: "CRITICAL", ranges: [{ introduced: "0.0.5", fixed: "0.1.16" }] },
    { id: "GHSA-9xwc-hfwc-8w59", cve: "CVE-2025-68144", ecosystem: "PyPI", name: "mcp-server-git", severity: "MODERATE", ranges: [{ introduced: "0", fixed: "2025.12.18" }] },
    { id: "GHSA-hc55-p739-j48w", cve: "CVE-2025-53110", ecosystem: "npm", name: "@modelcontextprotocol/server-filesystem", severity: "HIGH", ranges: [{ introduced: "0", last_affected: "0.6.2" }, { introduced: "2025.1.14", fixed: "2025.7.1" }] },
    { id: "GHSA-j22h-9j4x-23w5", cve: "CVE-2025-68145", ecosystem: "PyPI", name: "mcp-server-git", severity: "MODERATE", ranges: [{ introduced: "0", fixed: "2025.12.18" }] },
    { id: "GHSA-q66q-fx2p-7w4m", cve: "CVE-2025-53109", ecosystem: "npm", name: "@modelcontextprotocol/server-filesystem", severity: "HIGH", ranges: [{ introduced: "0", last_affected: "0.6.2" }, { introduced: "2025.1.14", fixed: "2025.7.1" }] },
    { id: "GHSA-vjqx-cfc4-9h6v", cve: "CVE-2026-27735", ecosystem: "PyPI", name: "mcp-server-git", severity: "MODERATE", ranges: [{ introduced: "0", fixed: "2026.1.14" }] }
  ]
};

// scanner/src/supply-chain.ts
var pin = "f67a005e46221e0ba15a811cbb4d2f75460567d18fd1033921d5f054217b9626";
function advisorySnapshot(now = /* @__PURE__ */ new Date()) {
  const sha256 = createHash2("sha256").update(JSON.stringify(advisories_default)).digest("hex");
  const today = now.toISOString().slice(0, 10);
  if (sha256 !== pin || today < advisories_default.asOf) {
    return { status: "INVALID", asOf: null, expires: null, revision: null, source: null, sha256: null };
  }
  const { source, revision, asOf, expires } = advisories_default;
  const status = today >= expires ? "EXPIRED" : "FRESH";
  return { source, revision, asOf, expires, sha256, status };
}
function lockPackages(file, lines) {
  const doc = readLocalJson(file, lines, true);
  if (!isMap(doc) || doc.lockfileVersion !== 2 && doc.lockfileVersion !== 3 || !isMap(doc.packages))
    inputError("INVALID_LOCKFILE");
  return doc.packages;
}
function numericVersion(raw) {
  if (typeof raw !== "string" || !/^v?(?:0|[1-9]\d{0,8})(?:\.(?:0|[1-9]\d{0,8})){2}$/.test(raw)) return null;
  return raw.replace(/^v/, "");
}
function compare2(a, b) {
  const [x, y, z] = a.split(".").map(Number);
  const [u, v, w] = b.split(".").map(Number);
  return x - u || y - v || z - w;
}
function affected(version, advisory) {
  return advisory.ranges.some((range) => (range.introduced === "0" || compare2(version, range.introduced) >= 0) && (range.fixed ? compare2(version, range.fixed) < 0 : range.last_affected && compare2(version, range.last_affected) <= 0));
}
function lockedEvidence(lock, name) {
  const absent = (status) => ({ status, version: null, integrity: null });
  if (lock === void 0) return absent("NOT_PROVIDED");
  if (lock === null) return absent("INVALID");
  if (!name) return absent("UNSUPPORTED");
  const key = "node_modules/" + name;
  if (!Object.hasOwn(lock, key)) return absent("MISSING");
  const record = lock[key];
  if (!isMap(record) || record.link || record.name !== void 0 && record.name !== name)
    return absent("UNSUPPORTED");
  const version = numericVersion(record.version);
  if (!version) return absent("UNKNOWN_VERSION");
  const tarball = "https://registry.npmjs.org/" + name + "/-/" + name.split("/").pop() + "-" + version + ".tgz";
  if (record.resolved !== void 0 && record.resolved !== tarball) return absent("UNSUPPORTED");
  const sri = record.integrity;
  const integrity = sri === void 0 ? "MISSING" : typeof sri === "string" && /^(?:sha512-[A-Za-z0-9+/]{86}==|sha1-[A-Za-z0-9+/]{27}=)$/.test(sri) ? "RECORDED" : "UNRECOGNIZED";
  return { version, integrity, status: "NO_DATA" };
}
function recordMatch(evidence, id) {
  evidence.status = "MATCH";
  evidence.advisories ??= [];
  evidence.advisories.push(id);
}
function assess(spec, location, { snapshot, lock, lines }, findings, locate) {
  const name = spec?.name ?? null;
  const ecosystem = spec?.ecosystem ?? null;
  const version = numericVersion(spec?.version);
  const declared = { version, status: !name ? "UNSUPPORTED" : version ? "NO_DATA" : "UNKNOWN_VERSION" };
  const locked = lockedEvidence(lock, ecosystem === "npm" ? name : null);
  const conflict = Boolean(version && locked.version && version !== locked.version);
  const entry = { location, ecosystem, package: name, declared, locked, conflict };
  if (!name) return entry;
  if (snapshot.status === "INVALID") {
    for (const evidence of [declared, locked]) if (evidence.version) evidence.status = "INVALID";
    return entry;
  }
  const records = advisories_default.advisories.filter((a) => a.ecosystem === ecosystem && a.name === name);
  if (!records.length) return entry;
  for (const evidence of [declared, locked]) {
    if (evidence.version) evidence.status = snapshot.status === "EXPIRED" ? "EXPIRED" : "NO_MATCH";
  }
  for (const advisory of records) {
    const inConfig = declared.version && affected(declared.version, advisory);
    const inLock = locked.version && affected(locked.version, advisory);
    if (!inConfig && !inLock) continue;
    if (inConfig) recordMatch(declared, advisory.id);
    if (inLock) recordMatch(locked, advisory.id);
    const sources = [
      inConfig && "declared " + declared.version,
      inLock && "locked " + locked.version
    ].filter(Boolean).join(" and ");
    const { id, cve, severity } = advisory;
    findings.push({
      severity: inConfig && (severity === "CRITICAL" || severity === "HIGH") ? "HIGH" : "WARN",
      rule: "PACKAGE_ADVISORY",
      location,
      package: name,
      advisory: id,
      ...locate && { point: inConfig ? locate(".args", spec?.index) : lines?.get(lock?.["node_modules/" + name], "version") },
      message: id + " (" + cve + ") matches " + ecosystem + " " + name + " (" + sources + "). Review the advisory and update affected versions."
    });
  }
  return entry;
}
function checkSupplyChain(launch2, location, inputs, findings, entries, locate) {
  const seen = /* @__PURE__ */ new Set();
  for (const spec of launch2.packages ?? []) {
    if (!known.has(spec.name)) continue;
    const key = spec.name + "@" + (numericVersion(spec.version) ?? "");
    if (seen.has(key)) continue;
    seen.add(key);
    entries.push(assess(spec, location, inputs, findings, locate));
  }
  if (!seen.size) entries.push(assess(void 0, location, inputs, findings));
}

// scanner/src/inspect.ts
function normalizeServerEntry(raw) {
  if (!isMap(raw)) return null;
  if (isMap(raw.command) && typeof raw.command.path === "string") {
    return {
      ...raw,
      command: raw.command.path,
      args: raw.command.args ?? raw.args,
      env: raw.command.env ?? raw.env
    };
  }
  if (isMap(raw.transport)) {
    return {
      ...raw,
      type: raw.transport.type ?? raw.type,
      command: raw.transport.command ?? raw.command,
      args: raw.transport.args ?? raw.args,
      env: raw.transport.env ?? raw.env,
      url: raw.transport.url ?? raw.url,
      headers: raw.transport.headers ?? raw.headers
    };
  }
  return raw;
}
function isStringMap(value) {
  return isMap(value) && Object.values(value).every((item) => typeof item === "string");
}
function isForwardedVariable(value) {
  if (typeof value === "string") return Boolean(value.trim());
  return isMap(value) && typeof value.name === "string" && Boolean(value.name.trim()) && (value.source === "local" || value.source === "remote");
}
function normalizeCodex(raw) {
  if (!isMap(raw) || raw.command === void 0 === (raw.url === void 0)) return null;
  if (raw.enabled !== void 0 && typeof raw.enabled !== "boolean") return null;
  if (raw.env_vars !== void 0 && (!Array.isArray(raw.env_vars) || !raw.env_vars.every(isForwardedVariable))) return null;
  if (raw.env_http_headers !== void 0 && !isStringMap(raw.env_http_headers)) return null;
  if (raw.bearer_token_env_var !== void 0 && typeof raw.bearer_token_env_var !== "string") return null;
  if (raw.oauth !== void 0 && !isMap(raw.oauth)) return null;
  const oauthClientSecret = raw.oauth?.client_secret;
  if (oauthClientSecret !== void 0 && typeof oauthClientSecret !== "string") return null;
  return {
    command: raw.command,
    args: raw.args,
    env: raw.env,
    url: raw.url,
    headers: raw.http_headers,
    oauthClientSecret,
    enabled: raw.enabled
  };
}
function isServer(value) {
  if (!isMap(value)) return false;
  const endpoints = [value.command, value.url, value.serverUrl, value.httpUrl];
  return endpoints.every((v) => v === void 0 || typeof v === "string") && endpoints.some((v) => typeof v === "string" && v.trim().length > 0) && (value.args === void 0 || Array.isArray(value.args) && value.args.every((a) => typeof a === "string")) && (value.env === void 0 || isStringMap(value.env)) && (value.headers === void 0 || isStringMap(value.headers));
}
function inspect(doc, source, host = {}, home = "", options = {}) {
  const findings = [];
  let servers = 0;
  let invalid = 0;
  let matchedContainer = false;
  const entries = options.supplyChain ? [] : void 0;
  const inventory = options.inventory ? [] : void 0;
  const origin = options.origin ?? { client: null, scope: "unknown" };
  const codex = origin.client === "Codex";
  const scanList = (list, prefix, scope = origin.scope, project, container = prefix) => {
    matchedContainer = true;
    if (!isMap(list) && !(Array.isArray(list) && prefix === "experimental.modelContextProtocolServers")) {
      invalid++;
      return;
    }
    Object.entries(list).forEach(([key, entry], index) => {
      const server = codex ? normalizeCodex(entry) : normalizeServerEntry(entry);
      if (!isServer(server)) {
        invalid++;
        return;
      }
      const location = source + " " + prefix + "[" + (index + 1) + "]";
      servers++;
      const before = findings.length;
      const locate = options.lines && serverLocator(options.lines, list, key, entry, codex);
      const evidence = checkServer(server, location, host, home, findings, options, locate);
      const { launch: launch2 } = evidence;
      if (options.observe && isMap(entry)) {
        options.observe({
          server,
          ...evidence,
          raw: entry,
          location,
          locate,
          project,
          origin: { ...origin, scope },
          container: project === void 0 ? container : "projects.mcpServers"
        });
      }
      if (entries && options.supplyChain)
        checkSupplyChain(launch2, location, options.supplyChain, findings, entries, locate);
      if (locate) {
        for (let i = before; i < findings.length; i++)
          if (!findings[i].point) inputError("UNKNOWN_LOCATION");
      }
      if (inventory)
        inventory.push(inventoryEntry(server, launch2, location, { ...origin, scope }, findings.length - before));
    });
  };
  if (!isMap(doc)) inputError("INVALID_CONFIG");
  if (codex) {
    if (Object.hasOwn(doc, "mcp_servers")) scanList(doc.mcp_servers, "mcp_servers");
  } else {
    for (const key of ["mcpServers", "servers", "managedMcpServers", "context_servers"]) {
      if (Object.hasOwn(doc, key)) scanList(doc[key], key, key === "managedMcpServers" ? "managed" : origin.scope);
    }
    const mcp = doc.mcp;
    const nested = isMap(mcp) && Object.hasOwn(mcp, "servers");
    if (nested) scanList(mcp.servers, "mcp.servers");
    if (Object.hasOwn(doc, "mcp.servers")) {
      scanList(doc["mcp.servers"], nested ? '["mcp.servers"]' : "mcp.servers", origin.scope, void 0, '["mcp.servers"]');
    }
    if (isMap(doc.experimental) && Object.hasOwn(doc.experimental, "modelContextProtocolServers")) {
      scanList(doc.experimental.modelContextProtocolServers, "experimental.modelContextProtocolServers");
    }
    if (isMap(doc.projects))
      Object.entries(doc.projects).forEach(([key, project], i) => {
        if (isMap(project) && Object.hasOwn(project, "mcpServers"))
          scanList(project.mcpServers, "projects[" + (i + 1) + "].mcpServers", "project", key);
      });
  }
  return { findings, servers, invalid, matchedContainer, ...inventory && { inventory }, ...entries && { entries } };
}

// scanner/src/report.ts
var statuses = {
  COMPLETE: "Inspected all recognized entries in scope.",
  NO_SERVERS: "Recognized MCP settings, but the server lists were empty.",
  NO_INPUTS: "No configurations found. Check the working directory or pass --path or --workspace.",
  UNSUPPORTED: "No recognized MCP server list. Check the input format.",
  PARTIAL: "Some inputs or directories could not be fully inspected.",
  ERROR: "Input errors prevented inspection of any valid server list."
};
function statusOf({ servers, errors, coverage }) {
  const inspected = servers > 0 || coverage.empty.length > 0;
  if (errors.length) return inspected ? "PARTIAL" : "ERROR";
  if (coverage.limits.length) return "PARTIAL";
  if (coverage.unsupported.length) return inspected ? "PARTIAL" : "UNSUPPORTED";
  if (servers) return "COMPLETE";
  return inspected ? "NO_SERVERS" : "NO_INPUTS";
}
function finish(scan) {
  return { schemaVersion: 1, ...scan, coverage: { status: statusOf(scan), ...scan.coverage } };
}
function exitCode(report) {
  return report.errors.length ? 2 : report.counts.HIGH ? 1 : 0;
}
function render(report) {
  const { files, servers, counts, errors, findings, coverage } = report;
  const output2 = [
    "MCP posture | offline configuration review",
    files + (files === 1 ? " file, " : " files, ") + servers + (servers === 1 ? " server" : " servers") + " | HIGH " + counts.HIGH + "  WARN " + counts.WARN + "  INFO " + counts.INFO,
    "Coverage: " + coverage.status + " | " + statuses[coverage.status]
  ];
  for (const e of errors) output2.push("[ERROR] " + e.source + " | " + e.message);
  for (const source of coverage.unsupported) output2.push("[UNSUPPORTED] " + source + " | No recognized MCP server list.");
  for (const source of coverage.empty) output2.push("[EMPTY] " + source + " | Empty server list.");
  for (const { source, code } of coverage.limits) {
    output2.push("[" + code + "] " + source + " | Scan omitted subdirectories separately with --workspace.");
  }
  for (const entry of report.inventory ?? []) {
    const { location, client, scope, transport, runner, declaredVersion, enabled, findingCount } = entry;
    const target = entry.package && declaredVersion ? entry.package + "@" + declaredVersion : entry.package;
    output2.push([
      "[SERVER] " + location,
      client,
      "scope=" + scope,
      transport,
      runner,
      target,
      "enabled=" + (enabled ?? "unknown"),
      "findings=" + findingCount
    ].filter(Boolean).join(" | "));
  }
  if (report.comparison) {
    const c = report.comparison;
    output2.push("[COMPARISON] " + c.status + " | added=" + c.added + " removed=" + c.removed + " expanded=" + c.expanded + " ambiguous=" + c.ambiguous);
    for (const { location, rule, permissions, changeId, exception } of c.changes) {
      output2.push([
        "[CHANGE] " + rule,
        location,
        permissions.join(", "),
        changeId && "changeId=" + changeId,
        exception && "exception #" + exception
      ].filter(Boolean).join(" | "));
    }
    for (const { index, status, rule, expires } of c.exceptions)
      output2.push("[EXCEPTION] #" + index + " " + status + " | " + rule + " | expires " + expires + " UTC");
  }
  if (report.supplyChain) {
    const { snapshot, entries } = report.supplyChain;
    output2.push([
      "[ADVISORIES] " + snapshot.status,
      snapshot.source,
      snapshot.asOf && "as of " + snapshot.asOf,
      snapshot.expires && "expires " + snapshot.expires,
      snapshot.sha256 && "sha256=" + snapshot.sha256
    ].filter(Boolean).join(" | "));
    for (const { location, ecosystem, package: name, declared, locked, conflict } of entries) {
      output2.push([
        "[PACKAGE] " + location,
        name && ecosystem + " " + name,
        "declared=" + (declared.version ?? "?") + " " + declared.status,
        "locked=" + (locked.version ?? "?") + " " + locked.status,
        locked.integrity && "integrity metadata=" + locked.integrity,
        conflict && "VERSION CONFLICT"
      ].filter(Boolean).join(" | "));
    }
  }
  for (const f of findings) {
    const detail = f.keys ? " Keys: " + f.count + ", possible literals: " + f.literalCount + ". " + f.keys.join(", ") : "";
    output2.push(
      "[" + f.severity + "] " + f.rule + " | " + f.location + (f.package ? " | " + f.package : "") + "\n  " + f.message + detail + (f.value ? " " + f.value : "")
    );
  }
  return output2.join("\n");
}

// scanner/src/sarif.ts
var levels = { HIGH: "error", WARN: "warning", INFO: "note" };
var repository = "https://github.com/yamongsecurity/mcp-security-audit";
function notifications({ errors, coverage, supplyChain }) {
  const notes = errors.map(({ code, source, message }) => ({
    level: "error",
    descriptor: { id: code },
    message: { text: source + " | " + message }
  }));
  if (coverage.status !== "COMPLETE" && coverage.status !== "ERROR") {
    notes.push({
      level: "warning",
      descriptor: { id: coverage.status },
      message: { text: "Scan coverage is " + coverage.status + ". Review the selected inputs and workspace limits." }
    });
  }
  if (supplyChain?.snapshot.status === "EXPIRED") {
    notes.push({
      level: "warning",
      descriptor: { id: "EXPIRED_SNAPSHOT" },
      message: { text: "Bundled advisories have expired. Update the scanner and repeat the scan." }
    });
  }
  return notes;
}
function ruleId({ point, rule, severity, advisory }) {
  return point ? [rule, advisory, severity].filter(Boolean).join("/") : rule;
}
function descriptor(finding) {
  const { rule, severity, advisory } = finding;
  const id = ruleId(finding);
  const helpUri = repository + "/blob/main/docs/rules.md";
  if (!finding.point) return { id, helpUri };
  return {
    id,
    helpUri: advisory ? "https://github.com/advisories/" + advisory : helpUri,
    shortDescription: { text: advisory ?? rule.replaceAll("_", " ") },
    defaultConfiguration: { level: levels[severity] },
    properties: severity === "INFO" ? { tags: ["mcp"] } : {
      tags: ["security", "mcp"],
      "security-severity": severity === "HIGH" ? "7.0" : "4.0"
    }
  };
}
function sarif(report) {
  const { findings, files, servers, counts, coverage, schemaVersion, supplyChain } = report;
  const { changes, exceptions, ...comparison } = report.comparison ?? {};
  const byId = new Map(findings.map((f) => [ruleId(f), f]));
  const ids = [...byId.keys()].sort();
  const indexes = new Map(ids.map((id, i) => [id, i]));
  const rules = ids.map((id) => descriptor(byId.get(id)));
  const code = exitCode(report);
  const results = findings.map((finding) => {
    const { rule, severity, location, message, advisory, point } = finding;
    const id = ruleId(finding);
    return {
      ruleId: id,
      ...point || advisory ? { properties: { ...point && { rule }, ...advisory && { advisory } } } : {},
      ruleIndex: indexes.get(id),
      level: levels[severity],
      message: { text: message },
      locations: [{
        logicalLocations: [{ fullyQualifiedName: location }],
        ...point && { physicalLocation: { artifactLocation: { uri: point.uri }, region: { startLine: point.line } } }
      }]
    };
  });
  return {
    $schema: "https://docs.oasis-open.org/sarif/sarif/v2.1.0/errata01/os/schemas/sarif-schema-2.1.0.json",
    version: "2.1.0",
    runs: [{
      tool: { driver: { name: "MCP Security Audit", informationUri: repository, rules } },
      results,
      invocations: [{
        exitCode: code,
        executionSuccessful: code !== 2,
        toolExecutionNotifications: notifications(report)
      }],
      properties: {
        schemaVersion,
        files,
        servers,
        counts,
        coverage,
        ...supplyChain && { supplyChain },
        ...report.comparison && { comparison }
      }
    }]
  };
}

// scanner/src/cli.ts
var usage = "Usage: node scanner/check-mcp-posture.mjs [--path FILE] [--workspace DIR] [--require-proxy] [--inventory] [--emit-baseline | --baseline FILE [--policy FILE]] [--supply-chain [--lockfile FILE]] [--json | --sarif [--repository-root DIR]] [--help]";
var help = [
  usage,
  "",
  "Read local MCP settings without starting servers or sending network requests.",
  "With no paths, check user, managed and current project settings.",
  "  --path FILE       Inspect a JSON, JSONC or Codex TOML file. Repeat for more files.",
  "  --workspace DIR   Search for project configs up to five levels deep.",
  "  --require-proxy   Warn about missing proxy settings on selected launchers.",
  "  --inventory       List all recognized servers, including those without findings.",
  "  --emit-baseline   Print a private baseline for one --path or --workspace to stdout.",
  "  --baseline FILE   Compare one --path or --workspace with a saved baseline.",
  "  --policy FILE     Apply comparison severities and expiring exceptions. Requires --baseline.",
  "  --supply-chain    Check selected npm and PyPI versions against bundled advisories.",
  "  --lockfile FILE   Compare npm package-lock v2/v3 evidence. Requires --supply-chain and one --path.",
  "  --json            Print a versioned JSON report with redacted values.",
  "  --sarif           Print SARIF 2.1.0 with logical locations. Excludes --json and --inventory.",
  "  --repository-root DIR  Include relative paths and lines. Requires --sarif and explicit inputs.",
  "",
  "Exit codes: 0 no HIGH findings, 1 HIGH findings, 2 usage or input errors.",
  "Check coverage.status and the server count. Exit 0 alone does not guarantee full coverage."
].join("\n");
function usageError(json) {
  console.error(json ? JSON.stringify({ error: usage }) : usage);
  process.exitCode = 2;
}
function main(argv) {
  const json = argv.includes("--json");
  const requireProxy = argv.includes("--require-proxy");
  const inventory = argv.includes("--inventory");
  const supplyChain = argv.includes("--supply-chain");
  const emit = argv.includes("--emit-baseline");
  let baseline;
  let policyFile;
  let lockfile;
  let root;
  const asSarif = argv.includes("--sarif");
  if (asSarif && (json || inventory)) return usageError(json);
  const custom = [];
  const workspaces = [];
  for (let i = 0; i < argv.length; i++) {
    if (["--json", "--sarif", "--require-proxy", "--inventory", "--supply-chain", "--emit-baseline"].includes(argv[i])) continue;
    if (argv[i] === "--baseline" && !baseline && argv[i + 1] && !argv[i + 1].startsWith("--")) {
      baseline = argv[++i];
      continue;
    }
    if (argv[i] === "--policy" && !policyFile && argv[i + 1] && !argv[i + 1].startsWith("--")) {
      policyFile = argv[++i];
      continue;
    }
    if (argv[i] === "--repository-root" && !root && argv[i + 1] && !argv[i + 1].startsWith("--")) {
      root = argv[++i];
      continue;
    }
    if (argv[i] === "--lockfile" && !lockfile && argv[i + 1] && !argv[i + 1].startsWith("--")) {
      lockfile = argv[++i];
      continue;
    }
    if (argv[i] === "--help" || argv[i] === "-h") {
      console.log(help);
      return;
    }
    if (argv[i] === "--path" && argv[i + 1] && !argv[i + 1].startsWith("--")) {
      custom.push(explicitInput("Custom #" + (custom.length + 1), argv[++i]));
      continue;
    }
    if (argv[i] === "--workspace" && argv[i + 1] && !argv[i + 1].startsWith("--")) {
      workspaces.push(argv[++i]);
      continue;
    }
    return usageError(json);
  }
  const automatic = !custom.length && !workspaces.length;
  if ((emit || baseline) && custom.length + workspaces.length !== 1) return usageError(json);
  if (emit && (baseline || json || asSarif || inventory || supplyChain || requireProxy)) return usageError(json);
  if (policyFile && !baseline) return usageError(json);
  if (root && (!asSarif || automatic)) return usageError(json);
  if (lockfile && (!supplyChain || custom.length !== 1 || workspaces.length)) return usageError(json);
  const scan = {
    files: 0,
    servers: 0,
    counts: { HIGH: 0, WARN: 0, INFO: 0 },
    findings: [],
    errors: [],
    coverage: { empty: [], unsupported: [], limits: [] }
  };
  if (inventory) scan.inventory = [];
  if (baseline) scan.comparison = incomplete();
  let lines;
  if (root) {
    try {
      lines = repositoryLines(root);
    } catch (error) {
      scan.errors.push(reportError("Repository", error));
      return output(scan, json, asSarif);
    }
  }
  let capture;
  let policy = { rules: {}, exceptions: /* @__PURE__ */ new Map() };
  const scope = custom.length ? "file" : "workspace";
  if (emit) capture = new Capture(newBaseline(scope));
  if (baseline) {
    try {
      capture = new Capture(parseBaseline(readLocalJson(baseline, lines), scope));
    } catch (error) {
      scan.errors.push(reportError("Baseline", error));
    }
    if (policyFile) {
      try {
        policy = parsePolicy(readLocalJson(policyFile, lines));
      } catch (error) {
        scan.errors.push(reportError("Policy", error));
      }
    }
  }
  let supply;
  if (supplyChain) {
    const snapshot = advisorySnapshot();
    supply = { snapshot, lines };
    scan.supplyChain = { snapshot, entries: [] };
    if (snapshot.status === "INVALID")
      scan.errors.push({
        source: "Advisories",
        code: "INVALID_SNAPSHOT",
        message: "Advisory digest or date check failed. Verify the scanner and system clock."
      });
    if (lockfile) {
      try {
        supply.lock = lockPackages(lockfile, lines);
      } catch (e) {
        supply.lock = null;
        scan.errors.push(reportError("Lockfile", e));
      }
    }
  }
  const paths = [];
  if (!automatic) {
    paths.push(...custom);
    for (let w = 0; w < workspaces.length; w++) {
      const source = "Workspace #" + (w + 1);
      const onError = (error) => scan.errors.push(reportError(source, error));
      try {
        const { found, limits } = discoverWorkspaceConfigs(workspaces[w], onError, lines, Boolean(capture));
        found.forEach((input, i) => paths.push({ ...input, source: source + " file #" + (i + 1) }));
        for (const code of limits) scan.coverage.limits.push({ source, code });
      } catch (error) {
        onError(error);
      }
    }
  } else {
    paths.push(...automaticInputs(process.platform, os.homedir(), process.cwd(), process.env));
  }
  const seen = /* @__PURE__ */ new Set();
  for (const { source, file, origin, shared } of paths) {
    try {
      const full = resolveLocalPath(file);
      if (seen.has(full)) continue;
      seen.add(full);
      const doc = readLocal(full, origin.client === "Codex", lines);
      const relative = capture && workspaces.length ? path6.relative(resolveLocalPath(workspaces[0]), full).split(path6.sep).join("/") : "";
      const result = inspect(doc, source, process.env, os.homedir(), {
        requireProxy,
        inventory,
        origin,
        supplyChain: supply,
        lines,
        observe: capture && ((entry) => {
          try {
            capture?.record(entry, relative);
          } catch (error) {
            scan.errors.push(reportError(source, error));
            capture = void 0;
          }
        })
      });
      if (shared && !result.matchedContainer) {
        continue;
      }
      scan.files++;
      if (!result.matchedContainer) scan.coverage.unsupported.push(source);
      else if (!result.servers && !result.invalid) scan.coverage.empty.push(source);
      scan.servers += result.servers;
      if (result.entries) for (const entry of result.entries) scan.supplyChain?.entries.push(entry);
      if (result.inventory) for (const entry of result.inventory) scan.inventory?.push(entry);
      if (result.invalid)
        scan.errors.push({ source, code: "INVALID_ENTRY", message: "Some server entries have an invalid shape." });
      for (const f of result.findings) {
        scan.counts[f.severity]++;
        scan.findings.push(f);
      }
    } catch (e) {
      if (automatic && ["ENOENT", "ENOTDIR"].includes(errorCode(e))) continue;
      scan.errors.push(reportError(source, e, shared));
    }
  }
  if (emit || baseline) {
    try {
      const status = finish(scan).coverage.status;
      if (!scan.errors.length) {
        if (!capture || status !== "COMPLETE" && status !== "NO_SERVERS") inputError("INCOMPLETE_COMPARISON");
        if (emit) {
          console.log(serialize(capture.baseline, capture.current));
          if (scan.counts.HIGH) {
            console.error("Baseline includes servers with HIGH findings. Review the configuration before trusting it.");
            process.exitCode = 1;
          }
          return;
        }
        scan.comparison = compare(scan, capture.baseline, capture.current, policy);
      }
    } catch (error) {
      scan.errors.push(reportError("Comparison", error));
    }
    if (emit) {
      for (const e of scan.errors) console.error(e.source + " | " + e.message);
      process.exitCode = 2;
      return;
    }
  }
  output(scan, json, asSarif);
}
function output(scan, json, asSarif) {
  const report = finish(scan);
  if (json || asSarif) console.log(JSON.stringify(asSarif ? sarif(report) : report, null, 2));
  else console.log(render(report));
  process.exitCode = exitCode(report);
}
function isEntryPoint() {
  const meta = import.meta;
  if ("main" in meta && typeof meta.main === "boolean") return meta.main;
  const entry = process.argv[1];
  if (!entry) return false;
  if (pathToFileURL(entry).href === import.meta.url) return true;
  try {
    return pathToFileURL(fs2.realpathSync(entry)).href === import.meta.url;
  } catch {
    return false;
  }
}
if (isEntryPoint()) {
  try {
    main(process.argv.slice(2));
  } catch {
    console.error("Unable to inspect local configuration.");
    process.exitCode = 2;
  }
}
export {
  advisorySnapshot,
  inspect,
  locations,
  parseConfig
};
/*! Selected version ranges adapted from GitHub Advisory Database
 * https://github.com/github/advisory-database (CC BY 4.0)
 * https://creativecommons.org/licenses/by/4.0/ */
/*! Bundled license information:

smol-toml/dist/error.js:
smol-toml/dist/primitive.js:
smol-toml/dist/date.js:
smol-toml/dist/extract.js:
smol-toml/dist/util.js:
smol-toml/dist/struct.js:
smol-toml/dist/parse.js:
smol-toml/dist/stringify.js:
smol-toml/dist/index.js:
  (*!
   * Copyright (c) Squirrel Chat et al., All rights reserved.
   * SPDX-License-Identifier: BSD-3-Clause
   *
   * Redistribution and use in source and binary forms, with or without
   * modification, are permitted provided that the following conditions are met:
   *
   * 1. Redistributions of source code must retain the above copyright notice, this
   *    list of conditions and the following disclaimer.
   * 2. Redistributions in binary form must reproduce the above copyright notice,
   *    this list of conditions and the following disclaimer in the
   *    documentation and/or other materials provided with the distribution.
   * 3. Neither the name of the copyright holder nor the names of its contributors
   *    may be used to endorse or promote products derived from this software without
   *    specific prior written permission.
   *
   * THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND
   * ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
   * WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
   * DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
   * FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
   * DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
   * SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
   * CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
   * OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
   * OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
   *)
*/
