#!/usr/bin/env node
// Generated from scanner/src/cli.ts by npm run build. Node.js 18+, no packages to install.
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJS = (cb, mod) => function __require() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// node_modules/semver/internal/lrucache.js
var require_lrucache = __commonJS({
  "node_modules/semver/internal/lrucache.js"(exports, module) {
    "use strict";
    var LRUCache = class {
      constructor() {
        this.max = 1e3;
        this.map = /* @__PURE__ */ new Map();
      }
      get(key) {
        const value = this.map.get(key);
        if (value === void 0) {
          return void 0;
        } else {
          this.map.delete(key);
          this.map.set(key, value);
          return value;
        }
      }
      delete(key) {
        return this.map.delete(key);
      }
      set(key, value) {
        const deleted = this.delete(key);
        if (!deleted && value !== void 0) {
          if (this.map.size >= this.max) {
            const firstKey = this.map.keys().next().value;
            this.delete(firstKey);
          }
          this.map.set(key, value);
        }
        return this;
      }
    };
    module.exports = LRUCache;
  }
});

// node_modules/semver/internal/parse-options.js
var require_parse_options = __commonJS({
  "node_modules/semver/internal/parse-options.js"(exports, module) {
    "use strict";
    var looseOption = Object.freeze({ loose: true });
    var emptyOpts = Object.freeze({});
    var parseOptions2 = (options) => {
      if (!options) {
        return emptyOpts;
      }
      if (typeof options !== "object") {
        return looseOption;
      }
      return options;
    };
    module.exports = parseOptions2;
  }
});

// node_modules/semver/internal/constants.js
var require_constants = __commonJS({
  "node_modules/semver/internal/constants.js"(exports, module) {
    "use strict";
    var SEMVER_SPEC_VERSION = "2.0.0";
    var MAX_LENGTH = 256;
    var MAX_SAFE_INTEGER = Number.MAX_SAFE_INTEGER || /* istanbul ignore next */
    9007199254740991;
    var MAX_SAFE_COMPONENT_LENGTH = 16;
    var MAX_SAFE_BUILD_LENGTH = MAX_LENGTH - 6;
    var WHITESPACE_CHARACTERS = [
      "	",
      "\n",
      "\v",
      "\f",
      "\r",
      " ",
      "\xA0",
      "\u1680",
      "\u2000",
      "\u2001",
      "\u2002",
      "\u2003",
      "\u2004",
      "\u2005",
      "\u2006",
      "\u2007",
      "\u2008",
      "\u2009",
      "\u200A",
      "\u2028",
      "\u2029",
      "\u202F",
      "\u205F",
      "\u3000",
      "\uFEFF"
    ];
    var RELEASE_TYPES = [
      "major",
      "premajor",
      "minor",
      "preminor",
      "patch",
      "prepatch",
      "prerelease"
    ];
    module.exports = {
      MAX_LENGTH,
      MAX_SAFE_COMPONENT_LENGTH,
      MAX_SAFE_BUILD_LENGTH,
      MAX_SAFE_INTEGER,
      WHITESPACE_CHARACTERS,
      RELEASE_TYPES,
      SEMVER_SPEC_VERSION,
      FLAG_INCLUDE_PRERELEASE: 1,
      FLAG_LOOSE: 2
    };
  }
});

// node_modules/semver/internal/debug.js
var require_debug = __commonJS({
  "node_modules/semver/internal/debug.js"(exports, module) {
    "use strict";
    var debug = typeof process === "object" && process.env && void 0 ? (...args) => console.error("SEMVER", ...args) : () => {
    };
    module.exports = debug;
  }
});

// node_modules/semver/internal/re.js
var require_re = __commonJS({
  "node_modules/semver/internal/re.js"(exports, module) {
    "use strict";
    var {
      MAX_SAFE_COMPONENT_LENGTH,
      MAX_SAFE_BUILD_LENGTH,
      MAX_LENGTH
    } = require_constants();
    var debug = require_debug();
    exports = module.exports = {};
    var re = exports.re = [];
    var safeRe = exports.safeRe = [];
    var src = exports.src = [];
    var safeSrc = exports.safeSrc = [];
    var t = exports.t = {};
    var R = 0;
    var LETTERDASHNUMBER = "[a-zA-Z0-9-]";
    var safeRegexReplacements = [
      ["\\s", 1],
      ["\\d", MAX_LENGTH],
      [LETTERDASHNUMBER, MAX_SAFE_BUILD_LENGTH]
    ];
    var makeSafeRegex = (value) => {
      for (const [token, max] of safeRegexReplacements) {
        value = value.split(`${token}*`).join(`${token}{0,${max}}`).split(`${token}+`).join(`${token}{1,${max}}`);
      }
      return value;
    };
    var createToken = (name, value, isGlobal) => {
      const safe = makeSafeRegex(value);
      const index = R++;
      debug(name, index, value);
      t[name] = index;
      src[index] = value;
      safeSrc[index] = safe;
      re[index] = new RegExp(value, isGlobal ? "g" : void 0);
      safeRe[index] = new RegExp(safe, isGlobal ? "g" : void 0);
    };
    createToken("NUMERICIDENTIFIER", "0|[1-9]\\d*");
    createToken("NUMERICIDENTIFIERLOOSE", "\\d+");
    createToken("NONNUMERICIDENTIFIER", `\\d*[a-zA-Z-]${LETTERDASHNUMBER}*`);
    createToken("MAINVERSION", `(${src[t.NUMERICIDENTIFIER]})\\.(${src[t.NUMERICIDENTIFIER]})\\.(${src[t.NUMERICIDENTIFIER]})`);
    createToken("MAINVERSIONLOOSE", `(${src[t.NUMERICIDENTIFIERLOOSE]})\\.(${src[t.NUMERICIDENTIFIERLOOSE]})\\.(${src[t.NUMERICIDENTIFIERLOOSE]})`);
    createToken("PRERELEASEIDENTIFIER", `(?:${src[t.NONNUMERICIDENTIFIER]}|${src[t.NUMERICIDENTIFIER]})`);
    createToken("PRERELEASEIDENTIFIERLOOSE", `(?:${src[t.NONNUMERICIDENTIFIER]}|${src[t.NUMERICIDENTIFIERLOOSE]})`);
    createToken("PRERELEASE", `(?:-(${src[t.PRERELEASEIDENTIFIER]}(?:\\.${src[t.PRERELEASEIDENTIFIER]})*))`);
    createToken("PRERELEASELOOSE", `(?:-?(${src[t.PRERELEASEIDENTIFIERLOOSE]}(?:\\.${src[t.PRERELEASEIDENTIFIERLOOSE]})*))`);
    createToken("BUILDIDENTIFIER", `${LETTERDASHNUMBER}+`);
    createToken("BUILD", `(?:\\+(${src[t.BUILDIDENTIFIER]}(?:\\.${src[t.BUILDIDENTIFIER]})*))`);
    createToken("FULLPLAIN", `v?${src[t.MAINVERSION]}${src[t.PRERELEASE]}?${src[t.BUILD]}?`);
    createToken("FULL", `^${src[t.FULLPLAIN]}$`);
    createToken("LOOSEPLAIN", `[v=\\s]*${src[t.MAINVERSIONLOOSE]}${src[t.PRERELEASELOOSE]}?${src[t.BUILD]}?`);
    createToken("LOOSE", `^${src[t.LOOSEPLAIN]}$`);
    createToken("GTLT", "((?:<|>)?=?)");
    createToken("XRANGEIDENTIFIERLOOSE", `${src[t.NUMERICIDENTIFIERLOOSE]}|x|X|\\*`);
    createToken("XRANGEIDENTIFIER", `${src[t.NUMERICIDENTIFIER]}|x|X|\\*`);
    createToken("XRANGEPLAIN", `[v=\\s]*(${src[t.XRANGEIDENTIFIER]})(?:\\.(${src[t.XRANGEIDENTIFIER]})(?:\\.(${src[t.XRANGEIDENTIFIER]})(?:${src[t.PRERELEASE]})?${src[t.BUILD]}?)?)?`);
    createToken("XRANGEPLAINLOOSE", `[v=\\s]*(${src[t.XRANGEIDENTIFIERLOOSE]})(?:\\.(${src[t.XRANGEIDENTIFIERLOOSE]})(?:\\.(${src[t.XRANGEIDENTIFIERLOOSE]})(?:${src[t.PRERELEASELOOSE]})?${src[t.BUILD]}?)?)?`);
    createToken("XRANGE", `^${src[t.GTLT]}\\s*${src[t.XRANGEPLAIN]}$`);
    createToken("XRANGELOOSE", `^${src[t.GTLT]}\\s*${src[t.XRANGEPLAINLOOSE]}$`);
    createToken("COERCEPLAIN", `${"(^|[^\\d])(\\d{1,"}${MAX_SAFE_COMPONENT_LENGTH}})(?:\\.(\\d{1,${MAX_SAFE_COMPONENT_LENGTH}}))?(?:\\.(\\d{1,${MAX_SAFE_COMPONENT_LENGTH}}))?`);
    createToken("COERCE", `${src[t.COERCEPLAIN]}(?:$|[^\\d])`);
    createToken("COERCEFULL", src[t.COERCEPLAIN] + `(?:${src[t.PRERELEASE]})?(?:${src[t.BUILD]})?(?:$|[^\\d])`);
    createToken("COERCERTL", src[t.COERCE], true);
    createToken("COERCERTLFULL", src[t.COERCEFULL], true);
    createToken("LONETILDE", "(?:~>?)");
    createToken("TILDETRIM", `(\\s*)${src[t.LONETILDE]}\\s+`, true);
    exports.tildeTrimReplace = "$1~";
    createToken("TILDE", `^${src[t.LONETILDE]}${src[t.XRANGEPLAIN]}$`);
    createToken("TILDELOOSE", `^${src[t.LONETILDE]}${src[t.XRANGEPLAINLOOSE]}$`);
    createToken("LONECARET", "(?:\\^)");
    createToken("CARETTRIM", `(\\s*)${src[t.LONECARET]}\\s+`, true);
    exports.caretTrimReplace = "$1^";
    createToken("CARET", `^${src[t.LONECARET]}${src[t.XRANGEPLAIN]}$`);
    createToken("CARETLOOSE", `^${src[t.LONECARET]}${src[t.XRANGEPLAINLOOSE]}$`);
    createToken("COMPARATORLOOSE", `^${src[t.GTLT]}\\s*(${src[t.LOOSEPLAIN]})$|^$`);
    createToken("COMPARATOR", `^${src[t.GTLT]}\\s*(${src[t.FULLPLAIN]})$|^$`);
    createToken("COMPARATORTRIM", `(\\s*)${src[t.GTLT]}\\s*(${src[t.LOOSEPLAIN]}|${src[t.XRANGEPLAIN]})`, true);
    exports.comparatorTrimReplace = "$1$2$3";
    createToken("HYPHENRANGE", `^\\s*(${src[t.XRANGEPLAIN]})\\s+-\\s+(${src[t.XRANGEPLAIN]})\\s*$`);
    createToken("HYPHENRANGELOOSE", `^\\s*(${src[t.XRANGEPLAINLOOSE]})\\s+-\\s+(${src[t.XRANGEPLAINLOOSE]})\\s*$`);
    createToken("STAR", "(<|>)?=?\\s*\\*");
    createToken("GTE0", "^\\s*>=\\s*0\\.0\\.0\\s*$");
    createToken("GTE0PRE", "^\\s*>=\\s*0\\.0\\.0-0\\s*$");
  }
});

// node_modules/semver/internal/identifiers.js
var require_identifiers = __commonJS({
  "node_modules/semver/internal/identifiers.js"(exports, module) {
    "use strict";
    var numeric = /^[0-9]+$/;
    var compareIdentifiers = (a, b) => {
      if (typeof a === "number" && typeof b === "number") {
        return a === b ? 0 : a < b ? -1 : 1;
      }
      const anum = numeric.test(a);
      const bnum = numeric.test(b);
      if (anum && bnum) {
        a = +a;
        b = +b;
      }
      return a === b ? 0 : anum && !bnum ? -1 : bnum && !anum ? 1 : a < b ? -1 : 1;
    };
    var rcompareIdentifiers = (a, b) => compareIdentifiers(b, a);
    module.exports = {
      compareIdentifiers,
      rcompareIdentifiers
    };
  }
});

// node_modules/semver/classes/semver.js
var require_semver = __commonJS({
  "node_modules/semver/classes/semver.js"(exports, module) {
    "use strict";
    var debug = require_debug();
    var { MAX_LENGTH, MAX_SAFE_INTEGER } = require_constants();
    var { safeRe: re, t } = require_re();
    var parseOptions2 = require_parse_options();
    var { compareIdentifiers } = require_identifiers();
    var isPrereleaseIdentifier = (prerelease, identifier) => {
      const identifiers = identifier.split(".");
      if (identifiers.length > prerelease.length) {
        return false;
      }
      for (let i = 0; i < identifiers.length; i++) {
        if (compareIdentifiers(prerelease[i], identifiers[i]) !== 0) {
          return false;
        }
      }
      return true;
    };
    var SemVer = class _SemVer {
      constructor(version, options) {
        options = parseOptions2(options);
        if (version instanceof _SemVer) {
          if (version.loose === !!options.loose && version.includePrerelease === !!options.includePrerelease) {
            return version;
          } else {
            version = version.version;
          }
        } else if (typeof version !== "string") {
          throw new TypeError(`Invalid version. Must be a string. Got type "${typeof version}".`);
        }
        if (version.length > MAX_LENGTH) {
          throw new TypeError(
            `version is longer than ${MAX_LENGTH} characters`
          );
        }
        debug("SemVer", version, options);
        this.options = options;
        this.loose = !!options.loose;
        this.includePrerelease = !!options.includePrerelease;
        const m = version.trim().match(options.loose ? re[t.LOOSE] : re[t.FULL]);
        if (!m) {
          throw new TypeError(`Invalid Version: ${version}`);
        }
        this.raw = version;
        this.major = +m[1];
        this.minor = +m[2];
        this.patch = +m[3];
        if (this.major > MAX_SAFE_INTEGER || this.major < 0) {
          throw new TypeError("Invalid major version");
        }
        if (this.minor > MAX_SAFE_INTEGER || this.minor < 0) {
          throw new TypeError("Invalid minor version");
        }
        if (this.patch > MAX_SAFE_INTEGER || this.patch < 0) {
          throw new TypeError("Invalid patch version");
        }
        if (!m[4]) {
          this.prerelease = [];
        } else {
          this.prerelease = m[4].split(".").map((id) => {
            if (/^[0-9]+$/.test(id)) {
              const num = +id;
              if (num >= 0 && num < MAX_SAFE_INTEGER) {
                return num;
              }
            }
            return id;
          });
        }
        this.build = m[5] ? m[5].split(".") : [];
        this.format();
      }
      format() {
        this.version = `${this.major}.${this.minor}.${this.patch}`;
        if (this.prerelease.length) {
          this.version += `-${this.prerelease.join(".")}`;
        }
        return this.version;
      }
      toString() {
        return this.version;
      }
      compare(other) {
        debug("SemVer.compare", this.version, this.options, other);
        if (!(other instanceof _SemVer)) {
          if (typeof other === "string" && other === this.version) {
            return 0;
          }
          other = new _SemVer(other, this.options);
        }
        if (other.version === this.version) {
          return 0;
        }
        return this.compareMain(other) || this.comparePre(other);
      }
      compareMain(other) {
        if (!(other instanceof _SemVer)) {
          other = new _SemVer(other, this.options);
        }
        if (this.major < other.major) {
          return -1;
        }
        if (this.major > other.major) {
          return 1;
        }
        if (this.minor < other.minor) {
          return -1;
        }
        if (this.minor > other.minor) {
          return 1;
        }
        if (this.patch < other.patch) {
          return -1;
        }
        if (this.patch > other.patch) {
          return 1;
        }
        return 0;
      }
      comparePre(other) {
        if (!(other instanceof _SemVer)) {
          other = new _SemVer(other, this.options);
        }
        if (this.prerelease.length && !other.prerelease.length) {
          return -1;
        } else if (!this.prerelease.length && other.prerelease.length) {
          return 1;
        } else if (!this.prerelease.length && !other.prerelease.length) {
          return 0;
        }
        let i = 0;
        do {
          const a = this.prerelease[i];
          const b = other.prerelease[i];
          debug("prerelease compare", i, a, b);
          if (a === void 0 && b === void 0) {
            return 0;
          } else if (b === void 0) {
            return 1;
          } else if (a === void 0) {
            return -1;
          } else if (a === b) {
            continue;
          } else {
            return compareIdentifiers(a, b);
          }
        } while (++i);
      }
      compareBuild(other) {
        if (!(other instanceof _SemVer)) {
          other = new _SemVer(other, this.options);
        }
        let i = 0;
        do {
          const a = this.build[i];
          const b = other.build[i];
          debug("build compare", i, a, b);
          if (a === void 0 && b === void 0) {
            return 0;
          } else if (b === void 0) {
            return 1;
          } else if (a === void 0) {
            return -1;
          } else if (a === b) {
            continue;
          } else {
            return compareIdentifiers(a, b);
          }
        } while (++i);
      }
      // preminor will bump the version up to the next minor release, and immediately
      // down to pre-release. premajor and prepatch work the same way.
      inc(release, identifier, identifierBase) {
        if (release.startsWith("pre")) {
          if (!identifier && identifierBase === false) {
            throw new Error("invalid increment argument: identifier is empty");
          }
          if (identifier) {
            const match = `-${identifier}`.match(this.options.loose ? re[t.PRERELEASELOOSE] : re[t.PRERELEASE]);
            if (!match || match[1] !== identifier) {
              throw new Error(`invalid identifier: ${identifier}`);
            }
          }
        }
        switch (release) {
          case "premajor":
            this.prerelease.length = 0;
            this.patch = 0;
            this.minor = 0;
            this.major++;
            this.inc("pre", identifier, identifierBase);
            break;
          case "preminor":
            this.prerelease.length = 0;
            this.patch = 0;
            this.minor++;
            this.inc("pre", identifier, identifierBase);
            break;
          case "prepatch":
            this.prerelease.length = 0;
            this.inc("patch", identifier, identifierBase);
            this.inc("pre", identifier, identifierBase);
            break;
          // If the input is a non-prerelease version, this acts the same as
          // prepatch.
          case "prerelease":
            if (this.prerelease.length === 0) {
              this.inc("patch", identifier, identifierBase);
            }
            this.inc("pre", identifier, identifierBase);
            break;
          case "release":
            if (this.prerelease.length === 0) {
              throw new Error(`version ${this.raw} is not a prerelease`);
            }
            this.prerelease.length = 0;
            break;
          case "major":
            if (this.minor !== 0 || this.patch !== 0 || this.prerelease.length === 0) {
              this.major++;
            }
            this.minor = 0;
            this.patch = 0;
            this.prerelease = [];
            break;
          case "minor":
            if (this.patch !== 0 || this.prerelease.length === 0) {
              this.minor++;
            }
            this.patch = 0;
            this.prerelease = [];
            break;
          case "patch":
            if (this.prerelease.length === 0) {
              this.patch++;
            }
            this.prerelease = [];
            break;
          // This probably shouldn't be used publicly.
          // 1.0.0 'pre' would become 1.0.0-0 which is the wrong direction.
          case "pre": {
            const base = Number(identifierBase) ? 1 : 0;
            if (this.prerelease.length === 0) {
              this.prerelease = [base];
            } else {
              let i = this.prerelease.length;
              while (--i >= 0) {
                if (typeof this.prerelease[i] === "number") {
                  this.prerelease[i]++;
                  i = -2;
                }
              }
              if (i === -1) {
                if (identifier === this.prerelease.join(".") && identifierBase === false) {
                  throw new Error("invalid increment argument: identifier already exists");
                }
                this.prerelease.push(base);
              }
            }
            if (identifier) {
              let prerelease = [identifier, base];
              if (identifierBase === false) {
                prerelease = [identifier];
              }
              if (isPrereleaseIdentifier(this.prerelease, identifier)) {
                const prereleaseBase = this.prerelease[identifier.split(".").length];
                if (isNaN(prereleaseBase)) {
                  this.prerelease = prerelease;
                }
              } else {
                this.prerelease = prerelease;
              }
            }
            break;
          }
          default:
            throw new Error(`invalid increment argument: ${release}`);
        }
        this.raw = this.format();
        if (this.build.length) {
          this.raw += `+${this.build.join(".")}`;
        }
        return this;
      }
    };
    module.exports = SemVer;
  }
});

// node_modules/semver/functions/compare.js
var require_compare = __commonJS({
  "node_modules/semver/functions/compare.js"(exports, module) {
    "use strict";
    var SemVer = require_semver();
    var compare4 = (a, b, loose) => new SemVer(a, loose).compare(new SemVer(b, loose));
    module.exports = compare4;
  }
});

// node_modules/semver/functions/eq.js
var require_eq = __commonJS({
  "node_modules/semver/functions/eq.js"(exports, module) {
    "use strict";
    var compare4 = require_compare();
    var eq = (a, b, loose) => compare4(a, b, loose) === 0;
    module.exports = eq;
  }
});

// node_modules/semver/functions/neq.js
var require_neq = __commonJS({
  "node_modules/semver/functions/neq.js"(exports, module) {
    "use strict";
    var compare4 = require_compare();
    var neq = (a, b, loose) => compare4(a, b, loose) !== 0;
    module.exports = neq;
  }
});

// node_modules/semver/functions/gt.js
var require_gt = __commonJS({
  "node_modules/semver/functions/gt.js"(exports, module) {
    "use strict";
    var compare4 = require_compare();
    var gt = (a, b, loose) => compare4(a, b, loose) > 0;
    module.exports = gt;
  }
});

// node_modules/semver/functions/gte.js
var require_gte = __commonJS({
  "node_modules/semver/functions/gte.js"(exports, module) {
    "use strict";
    var compare4 = require_compare();
    var gte = (a, b, loose) => compare4(a, b, loose) >= 0;
    module.exports = gte;
  }
});

// node_modules/semver/functions/lt.js
var require_lt = __commonJS({
  "node_modules/semver/functions/lt.js"(exports, module) {
    "use strict";
    var compare4 = require_compare();
    var lt = (a, b, loose) => compare4(a, b, loose) < 0;
    module.exports = lt;
  }
});

// node_modules/semver/functions/lte.js
var require_lte = __commonJS({
  "node_modules/semver/functions/lte.js"(exports, module) {
    "use strict";
    var compare4 = require_compare();
    var lte = (a, b, loose) => compare4(a, b, loose) <= 0;
    module.exports = lte;
  }
});

// node_modules/semver/functions/cmp.js
var require_cmp = __commonJS({
  "node_modules/semver/functions/cmp.js"(exports, module) {
    "use strict";
    var eq = require_eq();
    var neq = require_neq();
    var gt = require_gt();
    var gte = require_gte();
    var lt = require_lt();
    var lte = require_lte();
    var cmp = (a, op, b, loose) => {
      switch (op) {
        case "===":
          if (typeof a === "object") {
            a = a.version;
          }
          if (typeof b === "object") {
            b = b.version;
          }
          return a === b;
        case "!==":
          if (typeof a === "object") {
            a = a.version;
          }
          if (typeof b === "object") {
            b = b.version;
          }
          return a !== b;
        case "":
        case "=":
        case "==":
          return eq(a, b, loose);
        case "!=":
          return neq(a, b, loose);
        case ">":
          return gt(a, b, loose);
        case ">=":
          return gte(a, b, loose);
        case "<":
          return lt(a, b, loose);
        case "<=":
          return lte(a, b, loose);
        default:
          throw new TypeError(`Invalid operator: ${op}`);
      }
    };
    module.exports = cmp;
  }
});

// node_modules/semver/classes/comparator.js
var require_comparator = __commonJS({
  "node_modules/semver/classes/comparator.js"(exports, module) {
    "use strict";
    var ANY = /* @__PURE__ */ Symbol("SemVer ANY");
    var Comparator = class _Comparator {
      static get ANY() {
        return ANY;
      }
      constructor(comp, options) {
        options = parseOptions2(options);
        if (comp instanceof _Comparator) {
          if (comp.loose === !!options.loose) {
            return comp;
          } else {
            comp = comp.value;
          }
        }
        comp = comp.trim().split(/\s+/).join(" ");
        debug("comparator", comp, options);
        this.options = options;
        this.loose = !!options.loose;
        this.parse(comp);
        if (this.semver === ANY) {
          this.value = "";
        } else {
          this.value = this.operator + this.semver.version;
        }
        debug("comp", this);
      }
      parse(comp) {
        const r = this.options.loose ? re[t.COMPARATORLOOSE] : re[t.COMPARATOR];
        const m = comp.match(r);
        if (!m) {
          throw new TypeError(`Invalid comparator: ${comp}`);
        }
        this.operator = m[1] !== void 0 ? m[1] : "";
        if (this.operator === "=") {
          this.operator = "";
        }
        if (!m[2]) {
          this.semver = ANY;
        } else {
          this.semver = new SemVer(m[2], this.options.loose);
        }
      }
      toString() {
        return this.value;
      }
      test(version) {
        debug("Comparator.test", version, this.options.loose);
        if (this.semver === ANY || version === ANY) {
          return true;
        }
        if (typeof version === "string") {
          try {
            version = new SemVer(version, this.options);
          } catch (er) {
            return false;
          }
        }
        return cmp(version, this.operator, this.semver, this.options);
      }
      intersects(comp, options) {
        if (!(comp instanceof _Comparator)) {
          throw new TypeError("a Comparator is required");
        }
        if (this.operator === "") {
          if (this.value === "") {
            return true;
          }
          return new Range(comp.value, options).test(this.value);
        } else if (comp.operator === "") {
          if (comp.value === "") {
            return true;
          }
          return new Range(this.value, options).test(comp.semver);
        }
        options = parseOptions2(options);
        if (options.includePrerelease && (this.value === "<0.0.0-0" || comp.value === "<0.0.0-0")) {
          return false;
        }
        if (!options.includePrerelease && (this.value.startsWith("<0.0.0") || comp.value.startsWith("<0.0.0"))) {
          return false;
        }
        if (this.operator.startsWith(">") && comp.operator.startsWith(">")) {
          return true;
        }
        if (this.operator.startsWith("<") && comp.operator.startsWith("<")) {
          return true;
        }
        if (this.semver.version === comp.semver.version && this.operator.includes("=") && comp.operator.includes("=")) {
          return true;
        }
        if (cmp(this.semver, "<", comp.semver, options) && this.operator.startsWith(">") && comp.operator.startsWith("<")) {
          return true;
        }
        if (cmp(this.semver, ">", comp.semver, options) && this.operator.startsWith("<") && comp.operator.startsWith(">")) {
          return true;
        }
        return false;
      }
    };
    module.exports = Comparator;
    var parseOptions2 = require_parse_options();
    var { safeRe: re, t } = require_re();
    var cmp = require_cmp();
    var debug = require_debug();
    var SemVer = require_semver();
    var Range = require_range();
  }
});

// node_modules/semver/internal/trim-comparator-whitespace.js
var require_trim_comparator_whitespace = __commonJS({
  "node_modules/semver/internal/trim-comparator-whitespace.js"(exports, module) {
    "use strict";
    var {
      MAX_LENGTH,
      MAX_SAFE_BUILD_LENGTH,
      WHITESPACE_CHARACTERS
    } = require_constants();
    var whitespace = new Uint8Array(65536);
    for (const char of WHITESPACE_CHARACTERS) {
      whitespace[char.charCodeAt(0)] = 1;
    }
    var isWhitespace = (char) => char !== void 0 && whitespace[char.charCodeAt(0)] === 1;
    var isVersionPrefix = (char) => char === "v" || char === "=" || isWhitespace(char);
    var isDigit2 = (char) => char !== void 0 && char >= "0" && char <= "9";
    var isLetter = (char) => char !== void 0 && (char >= "a" && char <= "z" || char >= "A" && char <= "Z");
    var isIdentifierCharacter = (char) => isDigit2(char) || isLetter(char) || char === "-";
    var isVersionStart = (char) => isDigit2(char) || char === "x" || char === "X" || char === "*";
    var findDigitsEndIndex = (range, start, limit, digitRuns) => {
      if (!isDigit2(range[start])) {
        return start;
      }
      if (start >= digitRuns.start && start < digitRuns.end) {
        return Math.min(start + limit, digitRuns.end);
      }
      if (start >= digitRuns.previousStart && start < digitRuns.previousEnd) {
        return Math.min(start + limit, digitRuns.previousEnd);
      }
      let end = start + 1;
      while (isDigit2(range[end])) {
        end++;
      }
      digitRuns.previousStart = digitRuns.start;
      digitRuns.previousEnd = digitRuns.end;
      digitRuns.start = start;
      digitRuns.end = end;
      return Math.min(start + limit, end);
    };
    var findVersionNumberEndIndex = (range, start, loose, digitRuns) => {
      if (!loose && range[start] === "0") {
        return start + 1;
      }
      return findDigitsEndIndex(range, start, loose ? MAX_LENGTH : MAX_LENGTH + 1, digitRuns);
    };
    var findPrereleaseIdentifierEndIndex = (range, start, loose, digitRuns) => {
      const digitsEnd = findDigitsEndIndex(range, start, MAX_LENGTH, digitRuns);
      if (isLetter(range[digitsEnd]) || range[digitsEnd] === "-") {
        let end = digitsEnd + 1;
        const limit = end + MAX_SAFE_BUILD_LENGTH;
        while (end < limit && isIdentifierCharacter(range[end])) {
          end++;
        }
        return end;
      }
      return findVersionNumberEndIndex(range, start, loose, digitRuns);
    };
    var findPrereleaseEndIndex = (range, start, loose, digitRuns) => {
      const hyphen = range[start] === "-";
      if (!loose && !hyphen) {
        return start;
      }
      const identifierStart = start + (hyphen ? 1 : 0);
      let end = findPrereleaseIdentifierEndIndex(range, identifierStart, loose, digitRuns);
      if (end === identifierStart) {
        if (!loose || !hyphen) {
          return start;
        }
        end = findPrereleaseIdentifierEndIndex(range, start, loose, digitRuns);
      }
      while (range[end] === ".") {
        const next = findPrereleaseIdentifierEndIndex(range, end + 1, loose, digitRuns);
        if (next === end + 1) {
          break;
        }
        end = next;
      }
      return end;
    };
    var findBuildIdentifierEndIndex = (range, start) => {
      let end = start;
      while (end - start < MAX_SAFE_BUILD_LENGTH && isIdentifierCharacter(range[end])) {
        end++;
      }
      return end;
    };
    var findBuildEndIndex = (range, start) => {
      if (range[start] !== "+") {
        return start;
      }
      let end = findBuildIdentifierEndIndex(range, start + 1);
      if (end === start + 1) {
        return start;
      }
      while (range[end] === ".") {
        const next = findBuildIdentifierEndIndex(range, end + 1);
        if (next === end + 1) {
          break;
        }
        end = next;
      }
      return end;
    };
    var findLooseFullVersionEndIndex = (range, start, digitRuns) => {
      let end = start;
      for (let component = 0; component < 3; component++) {
        const next = findVersionNumberEndIndex(range, end, true, digitRuns);
        if (next === end) {
          return start;
        }
        end = next;
        if (component < 2) {
          if (range[end] !== ".") {
            return start;
          }
          end++;
        }
      }
      const prereleaseEnd = findPrereleaseEndIndex(range, end, true, digitRuns);
      return findBuildEndIndex(range, prereleaseEnd);
    };
    var findPartialVersionComponentEndIndex = (range, start, digitRuns) => {
      if (isDigit2(range[start])) {
        return findVersionNumberEndIndex(range, start, false, digitRuns);
      }
      return isVersionStart(range[start]) ? start + 1 : start;
    };
    var findPartialVersionEndIndex = (range, start, digitRuns) => {
      let end = findPartialVersionComponentEndIndex(range, start, digitRuns);
      for (let component = 0; component < 2; component++) {
        if (range[end] !== ".") {
          return end;
        }
        const next = findPartialVersionComponentEndIndex(range, end + 1, digitRuns);
        if (next === end + 1) {
          return end;
        }
        end = next;
      }
      const prereleaseEnd = findPrereleaseEndIndex(range, end, false, digitRuns);
      return findBuildEndIndex(range, prereleaseEnd);
    };
    var findVersionEndIndex = (range, start, digitRuns) => {
      const fullVersionEnd = findLooseFullVersionEndIndex(range, start, digitRuns);
      return fullVersionEnd !== start ? fullVersionEnd : findPartialVersionEndIndex(range, start, digitRuns);
    };
    var findRemovableWhitespaceIndex = (range, matchStart) => {
      let position = matchStart;
      if (isWhitespace(range[position])) {
        position++;
      }
      if (range[position] === "<" || range[position] === ">") {
        position++;
      }
      if (range[position] === "=") {
        position++;
      }
      return isWhitespace(range[position]) ? position : -1;
    };
    var trimComparatorWhitespace = (range) => {
      let result = "";
      let copyFrom = 0;
      let cursor = 0;
      const digitRuns = { start: -1, end: -1, previousStart: -1, previousEnd: -1 };
      while (cursor < range.length) {
        const matchStart = cursor;
        if (range[cursor] === "<" || range[cursor] === ">") {
          cursor++;
        } else if (!isVersionPrefix(range[cursor]) && !isVersionStart(range[cursor])) {
          cursor++;
          continue;
        }
        while (cursor < range.length && isVersionPrefix(range[cursor])) {
          cursor++;
        }
        if (!isVersionStart(range[cursor])) {
          continue;
        }
        const whitespacePosition = findRemovableWhitespaceIndex(range, matchStart);
        if (whitespacePosition !== -1) {
          result += range.slice(copyFrom, whitespacePosition);
          copyFrom = whitespacePosition + 1;
        }
        cursor = findVersionEndIndex(range, cursor, digitRuns);
      }
      return result + range.slice(copyFrom);
    };
    module.exports = trimComparatorWhitespace;
  }
});

// node_modules/semver/classes/range.js
var require_range = __commonJS({
  "node_modules/semver/classes/range.js"(exports, module) {
    "use strict";
    var SPACE_CHARACTERS = /\s+/g;
    var Range = class _Range {
      constructor(range, options) {
        options = parseOptions2(options);
        if (range instanceof _Range) {
          if (range.loose === !!options.loose && range.includePrerelease === !!options.includePrerelease) {
            return range;
          } else {
            return new _Range(range.raw, options);
          }
        }
        if (range instanceof Comparator) {
          this.raw = range.value;
          this.set = [[range]];
          this.formatted = void 0;
          return this;
        }
        this.options = options;
        this.loose = !!options.loose;
        this.includePrerelease = !!options.includePrerelease;
        this.raw = range.trim().replace(SPACE_CHARACTERS, " ");
        this.set = this.raw.split("||").map((r) => this.parseRange(r.trim())).filter((c) => c.length);
        if (!this.set.length) {
          throw new TypeError(`Invalid SemVer Range: ${this.raw}`);
        }
        if (this.set.length > 1) {
          const first = this.set[0];
          this.set = this.set.filter((c) => !isNullSet(c[0]));
          if (this.set.length === 0) {
            this.set = [first];
          } else if (this.set.length > 1) {
            for (const c of this.set) {
              if (c.length === 1 && isAny(c[0])) {
                this.set = [c];
                break;
              }
            }
          }
        }
        this.formatted = void 0;
      }
      get range() {
        if (this.formatted === void 0) {
          this.formatted = "";
          for (let i = 0; i < this.set.length; i++) {
            if (i > 0) {
              this.formatted += "||";
            }
            const comps = this.set[i];
            for (let k = 0; k < comps.length; k++) {
              if (k > 0) {
                this.formatted += " ";
              }
              this.formatted += comps[k].toString().trim();
            }
          }
        }
        return this.formatted;
      }
      format() {
        return this.range;
      }
      toString() {
        return this.range;
      }
      parseRange(range) {
        range = range.replace(BUILDSTRIPRE, "");
        const memoOpts = (this.options.includePrerelease && FLAG_INCLUDE_PRERELEASE) | (this.options.loose && FLAG_LOOSE);
        const memoKey = memoOpts + ":" + range;
        const cached = cache.get(memoKey);
        if (cached) {
          return cached;
        }
        const loose = this.options.loose;
        const hr = loose ? re[t.HYPHENRANGELOOSE] : re[t.HYPHENRANGE];
        range = range.replace(hr, hyphenReplace(this.options.includePrerelease));
        debug("hyphen replace", range);
        range = trimComparatorWhitespace(range);
        debug("comparator trim", range);
        range = range.replace(re[t.TILDETRIM], tildeTrimReplace);
        debug("tilde trim", range);
        range = range.replace(re[t.CARETTRIM], caretTrimReplace);
        debug("caret trim", range);
        let rangeList = range.split(" ").map((comp) => parseComparator(comp, this.options)).join(" ").split(/\s+/).map((comp) => replaceGTE0(comp, this.options));
        if (loose) {
          rangeList = rangeList.filter((comp) => {
            debug("loose invalid filter", comp, this.options);
            return !!comp.match(re[t.COMPARATORLOOSE]);
          });
        }
        debug("range list", rangeList);
        const rangeMap = /* @__PURE__ */ new Map();
        const comparators = rangeList.map((comp) => new Comparator(comp, this.options));
        for (const comp of comparators) {
          if (isNullSet(comp)) {
            return [comp];
          }
          rangeMap.set(comp.value, comp);
        }
        if (rangeMap.size > 1 && rangeMap.has("")) {
          rangeMap.delete("");
        }
        const result = [...rangeMap.values()];
        cache.set(memoKey, result);
        return result;
      }
      intersects(range, options) {
        if (!(range instanceof _Range)) {
          throw new TypeError("a Range is required");
        }
        return this.set.some((thisComparators) => {
          return isSatisfiable(thisComparators, options) && range.set.some((rangeComparators) => {
            return isSatisfiable(rangeComparators, options) && thisComparators.every((thisComparator) => {
              return rangeComparators.every((rangeComparator) => {
                return thisComparator.intersects(rangeComparator, options);
              });
            });
          });
        });
      }
      // if ANY of the sets match ALL of its comparators, then pass
      test(version) {
        if (!version) {
          return false;
        }
        if (typeof version === "string") {
          try {
            version = new SemVer(version, this.options);
          } catch (er) {
            return false;
          }
        }
        for (let i = 0; i < this.set.length; i++) {
          if (testSet(this.set[i], version, this.options)) {
            return true;
          }
        }
        return false;
      }
    };
    module.exports = Range;
    var LRU = require_lrucache();
    var cache = new LRU();
    var parseOptions2 = require_parse_options();
    var Comparator = require_comparator();
    var debug = require_debug();
    var SemVer = require_semver();
    var trimComparatorWhitespace = require_trim_comparator_whitespace();
    var {
      safeRe: re,
      src,
      t,
      tildeTrimReplace,
      caretTrimReplace
    } = require_re();
    var { FLAG_INCLUDE_PRERELEASE, FLAG_LOOSE } = require_constants();
    var BUILDSTRIPRE = new RegExp(src[t.BUILD], "g");
    var isNullSet = (c) => c.value === "<0.0.0-0";
    var isAny = (c) => c.value === "";
    var isSatisfiable = (comparators, options) => {
      let result = true;
      const remainingComparators = comparators.slice();
      let testComparator = remainingComparators.pop();
      while (result && remainingComparators.length) {
        result = remainingComparators.every((otherComparator) => {
          return testComparator.intersects(otherComparator, options);
        });
        testComparator = remainingComparators.pop();
      }
      return result;
    };
    var parseComparator = (comp, options) => {
      comp = comp.replace(re[t.BUILD], "");
      debug("comp", comp, options);
      comp = replaceCarets(comp, options);
      debug("caret", comp);
      comp = replaceTildes(comp, options);
      debug("tildes", comp);
      comp = replaceXRanges(comp, options);
      debug("xrange", comp);
      comp = replaceStars(comp, options);
      debug("stars", comp);
      return comp;
    };
    var isX = (id) => !id || id.toLowerCase() === "x" || id === "*";
    var invalidXRangeOrder = (M, m, p) => isX(M) && !isX(m) || isX(m) && p && !isX(p);
    var replaceTildes = (comp, options) => {
      return comp.trim().split(/\s+/).map((c) => replaceTilde(c, options)).join(" ");
    };
    var replaceTilde = (comp, options) => {
      const r = options.loose ? re[t.TILDELOOSE] : re[t.TILDE];
      const z = options.includePrerelease ? "-0" : "";
      return comp.replace(r, (_, M, m, p, pr) => {
        debug("tilde", comp, _, M, m, p, pr);
        let ret;
        if (isX(M)) {
          ret = "";
        } else if (isX(m)) {
          ret = `>=${M}.0.0${z} <${+M + 1}.0.0-0`;
        } else if (isX(p)) {
          ret = `>=${M}.${m}.0${z} <${M}.${+m + 1}.0-0`;
        } else if (pr) {
          debug("replaceTilde pr", pr);
          ret = `>=${M}.${m}.${p}-${pr} <${M}.${+m + 1}.0-0`;
        } else {
          ret = `>=${M}.${m}.${p} <${M}.${+m + 1}.0-0`;
        }
        debug("tilde return", ret);
        return ret;
      });
    };
    var replaceCarets = (comp, options) => {
      return comp.trim().split(/\s+/).map((c) => replaceCaret(c, options)).join(" ");
    };
    var replaceCaret = (comp, options) => {
      debug("caret", comp, options);
      const r = options.loose ? re[t.CARETLOOSE] : re[t.CARET];
      const z = options.includePrerelease ? "-0" : "";
      return comp.replace(r, (_, M, m, p, pr) => {
        debug("caret", comp, _, M, m, p, pr);
        let ret;
        if (isX(M)) {
          ret = "";
        } else if (isX(m)) {
          ret = `>=${M}.0.0${z} <${+M + 1}.0.0-0`;
        } else if (isX(p)) {
          if (M === "0") {
            ret = `>=${M}.${m}.0${z} <${M}.${+m + 1}.0-0`;
          } else {
            ret = `>=${M}.${m}.0${z} <${+M + 1}.0.0-0`;
          }
        } else if (pr) {
          debug("replaceCaret pr", pr);
          if (M === "0") {
            if (m === "0") {
              ret = `>=${M}.${m}.${p}-${pr} <${M}.${m}.${+p + 1}-0`;
            } else {
              ret = `>=${M}.${m}.${p}-${pr} <${M}.${+m + 1}.0-0`;
            }
          } else {
            ret = `>=${M}.${m}.${p}-${pr} <${+M + 1}.0.0-0`;
          }
        } else {
          debug("no pr");
          if (M === "0") {
            if (m === "0") {
              ret = `>=${M}.${m}.${p} <${M}.${m}.${+p + 1}-0`;
            } else {
              ret = `>=${M}.${m}.${p} <${M}.${+m + 1}.0-0`;
            }
          } else {
            ret = `>=${M}.${m}.${p} <${+M + 1}.0.0-0`;
          }
        }
        debug("caret return", ret);
        return ret;
      });
    };
    var replaceXRanges = (comp, options) => {
      debug("replaceXRanges", comp, options);
      return comp.split(/\s+/).map((c) => replaceXRange(c, options)).join(" ");
    };
    var replaceXRange = (comp, options) => {
      comp = comp.trim();
      const r = options.loose ? re[t.XRANGELOOSE] : re[t.XRANGE];
      return comp.replace(r, (ret, gtlt, M, m, p, pr) => {
        debug("xRange", comp, ret, gtlt, M, m, p, pr);
        if (invalidXRangeOrder(M, m, p)) {
          return comp;
        }
        const xM = isX(M);
        const xm = xM || isX(m);
        const xp = xm || isX(p);
        const anyX = xp;
        if (gtlt === "=" && anyX) {
          gtlt = "";
        }
        pr = options.includePrerelease ? "-0" : "";
        if (xM) {
          if (gtlt === ">" || gtlt === "<") {
            ret = "<0.0.0-0";
          } else {
            ret = "*";
          }
        } else if (gtlt && anyX) {
          if (xm) {
            m = 0;
          }
          p = 0;
          if (gtlt === ">") {
            gtlt = ">=";
            if (xm) {
              M = +M + 1;
              m = 0;
              p = 0;
            } else {
              m = +m + 1;
              p = 0;
            }
          } else if (gtlt === "<=") {
            gtlt = "<";
            if (xm) {
              M = +M + 1;
            } else {
              m = +m + 1;
            }
          }
          if (gtlt === "<") {
            pr = "-0";
          }
          ret = `${gtlt + M}.${m}.${p}${pr}`;
        } else if (xm) {
          ret = `>=${M}.0.0${pr} <${+M + 1}.0.0-0`;
        } else if (xp) {
          ret = `>=${M}.${m}.0${pr} <${M}.${+m + 1}.0-0`;
        }
        debug("xRange return", ret);
        return ret;
      });
    };
    var replaceStars = (comp, options) => {
      debug("replaceStars", comp, options);
      return comp.trim().replace(re[t.STAR], "");
    };
    var replaceGTE0 = (comp, options) => {
      debug("replaceGTE0", comp, options);
      return comp.trim().replace(re[options.includePrerelease ? t.GTE0PRE : t.GTE0], "");
    };
    var hyphenReplace = (incPr) => ($0, from, fM, fm, fp, fpr, fb, to, tM, tm, tp, tpr) => {
      if (isX(fM)) {
        from = "";
      } else if (isX(fm)) {
        from = `>=${fM}.0.0${incPr ? "-0" : ""}`;
      } else if (isX(fp)) {
        from = `>=${fM}.${fm}.0${incPr ? "-0" : ""}`;
      } else if (fpr) {
        from = `>=${from}`;
      } else {
        from = `>=${from}${incPr ? "-0" : ""}`;
      }
      if (isX(tM)) {
        to = "";
      } else if (isX(tm)) {
        to = `<${+tM + 1}.0.0-0`;
      } else if (isX(tp)) {
        to = `<${tM}.${+tm + 1}.0-0`;
      } else if (tpr) {
        to = `<=${tM}.${tm}.${tp}-${tpr}`;
      } else if (incPr) {
        to = `<${tM}.${tm}.${+tp + 1}-0`;
      } else {
        to = `<=${to}`;
      }
      return `${from} ${to}`.trim();
    };
    var testSet = (set2, version, options) => {
      for (let i = 0; i < set2.length; i++) {
        if (!set2[i].test(version)) {
          return false;
        }
      }
      if (version.prerelease.length && !options.includePrerelease) {
        for (let i = 0; i < set2.length; i++) {
          debug(set2[i].semver);
          if (set2[i].semver === Comparator.ANY) {
            continue;
          }
          if (set2[i].semver.prerelease.length > 0) {
            const allowed = set2[i].semver;
            if (allowed.major === version.major && allowed.minor === version.minor && allowed.patch === version.patch) {
              return true;
            }
          }
        }
        return false;
      }
      return true;
    };
  }
});

// node_modules/semver/functions/satisfies.js
var require_satisfies = __commonJS({
  "node_modules/semver/functions/satisfies.js"(exports, module) {
    "use strict";
    var Range = require_range();
    var satisfies2 = (version, range, options) => {
      try {
        range = new Range(range, options);
      } catch (er) {
        return false;
      }
      return range.test(version);
    };
    module.exports = satisfies2;
  }
});

// scanner/src/cli.ts
import fs2 from "node:fs";
import os from "node:os";
import path5 from "node:path";
import { pathToFileURL } from "node:url";

// scanner/src/baseline.ts
import { createHash, randomBytes } from "node:crypto";

// scanner/src/filesystem.ts
import path from "node:path";
function pathSyntax(origin, layout, group) {
  const client2 = origin.client ?? origin.clientHint;
  if (layout === "opencode" && (group === "mcp" || group === "mcp.servers")) return "opencode";
  if (layout === "copilot-project" || layout === "shared-mcp" && group === "mcpServers") return "portable";
  if (client2 === "VS Code" && ["servers", "mcp.servers", '["mcp.servers"]'].includes(group)) return "editor";
  if (client2 === "Claude Code" && group === "managedMcpServers") return "portable";
  if (group !== "mcpServers") return;
  if (client2 === "Cursor") return "editor";
  if (client2 === "Gemini CLI") return "gemini";
  if (client2 === "Claude Code" || client2 === "GitHub Copilot CLI" || client2 === "VS Code" && layout === "standard" && origin.clientHint !== "VS Code") return "portable";
}
var xdgRoot = {
  editor: "${env:XDG_CONFIG_HOME}",
  portable: "${XDG_CONFIG_HOME}",
  opencode: "{env:XDG_CONFIG_HOME}",
  gemini: "${XDG_CONFIG_HOME}"
};
function xdgGitPath(value, syntax, envField = false) {
  if (!syntax) return false;
  const slash = value.search(/[\\/]/);
  if (slash < 0) return false;
  const root = value.slice(0, slash);
  const supported = root === xdgRoot[syntax] || syntax === "gemini" && (root === "$XDG_CONFIG_HOME" || envField && root === "%XDG_CONFIG_HOME%");
  if (!supported) return false;
  const normalized = normalizePosixPath(value);
  return normalized === root + "/git" || normalized === root + "/git/credentials";
}
function pathPrefixColon(before, after, syntax) {
  return /^[a-z]$/i.test(before) && /^[\\/]/.test(after) || /^\$\{?env$/i.test(before) || syntax === "opencode" && before === "{env" && /^[A-Za-z_]\w*\}/.test(after);
}
var scopeEnvKey = /^(?:ALLOWED_(?:DIRECTORIES|PATHS|ROOTS)|ROOT_(?:DIR|PATH)|WORKSPACE(?:_DIR|_ROOT)?|BASE_DIR)$/i;
function splitScopePaths(value, syntax) {
  const paths = [];
  let start = 0;
  for (let i = 0; i < value.length; i++) {
    if (!",;:".includes(value[i])) continue;
    const part = value.slice(start, i).trim();
    if (value[i] === ":" && pathPrefixColon(part, value.slice(i + 1), syntax)) continue;
    paths.push(part);
    start = i + 1;
  }
  paths.push(value.slice(start).trim());
  return paths.filter(Boolean);
}
var maxGrants = 3e4;
var maxAncestors = 1e5;
function normalizePosixPath(input) {
  return path.posix.normalize(input.replaceAll("\\", "/")).replace(/\/+$/, "");
}
function directoryPath(value, syntax) {
  if (value.length > 4096) return;
  const drive = /^[a-z]:(?=[\\/])/i.test(value) ? value.slice(0, 2).toUpperCase() : "";
  const root = drive + normalizePosixPath(value.slice(drive.length)) || "/";
  const parents = [];
  for (let p = root; p !== ".." && path.posix.dirname(p) !== p; ) {
    if (p === drive || !p.includes("/") && (/^[~$%]/.test(p) || syntax === "opencode" && /^\{env:[A-Za-z_]\w*\}$/.test(p))) break;
    if (parents.length >= 64) return;
    p = path.posix.dirname(p);
    parents.push(p);
  }
  return { root, parents };
}
function filesystemAccess(args, start, syntax) {
  let options = true, readOnly = false, ancestors = 0;
  const directories = [];
  const roots = /* @__PURE__ */ new Map();
  for (let i = start; i < args.length; i++) {
    const arg = args[i];
    const restricted = options && arg === "--read-only-dir";
    if (restricted) {
      if (!args[++i]) return "INVALID_PERMISSIONS";
    } else if (options && arg === "--") {
      options = false;
      continue;
    } else if (options && arg === "--read-only") {
      readOnly = true;
      continue;
    } else if (options && arg === "--transport") {
      i++;
      continue;
    } else if (options && arg.startsWith("-") && !arg.startsWith("--dir=")) continue;
    const value = options && !restricted ? arg.replace(/^--dir=/, "") : args[i];
    if (!value) continue;
    const dir = directoryPath(value, syntax);
    if (!dir || directories.length >= maxGrants || (ancestors += dir.parents.length) > maxAncestors)
      return "COMPARISON_LIMIT";
    directories.push({ ...dir, index: i, restricted });
    roots.set(dir.root, restricted || roots.get(dir.root) === true);
  }
  const writable = /* @__PURE__ */ new Set();
  const protectedRoots = /* @__PURE__ */ new Set();
  for (const dir of directories) {
    const { root, parents } = dir;
    dir.restricted = readOnly || !!roots.get(root) || parents.some((p) => roots.get(p));
    if (dir.restricted) {
      if (!parents.some((p) => readOnly ? roots.has(p) : roots.get(p))) protectedRoots.add(root);
    } else if (!parents.some((p) => roots.has(p))) writable.add(root);
  }
  return { directories, writable, protectedRoots };
}

// scanner/src/clients.ts
function client(id, name, layout, paths, shared = false) {
  return { id, name, layout, paths, shared };
}
function selectedFile(id, name, layout, input) {
  return { id, name, layout, input };
}
function discoveryMode(profile) {
  if (typeof profile.paths === "string") return "shared";
  return profile.input === void 0 ? "auto" : "export";
}
var llamaCpp = client("llama-cpp", "llama.cpp Web UI", "llama-cpp");
var llamaServer = "llama.cpp server";
var clients = [
  // These clients have platform-specific paths and legacy source labels in inputs.ts.
  client("claude-desktop", "Claude Desktop", "mcpServers"),
  client("claude-code", "Claude Code", "standard"),
  client("cursor", "Cursor", "mcpServers"),
  client("vscode", "VS Code", "standard"),
  client("windsurf", "Windsurf", "mcpServers"),
  client("cline", "Cline", "mcpServers"),
  client("roo-code", "Roo Code", "mcpServers"),
  client("zed", "Zed", "standard"),
  client("continue", "Continue", "continue", [{ root: "./.continue/mcpServers", directory: "continue" }]),
  client("gemini-cli", "Gemini CLI", "mcpServers"),
  client("codex", "Codex", "standard"),
  client("copilot-cli", "GitHub Copilot CLI", "copilot-project", ["./.github/mcp.json"]),
  // Known local settings.
  client("amazon-q", "Amazon Q Developer", "mcpServers", ["~/.aws/amazonq/default.json", "./.amazonq/default.json", "~/.aws/amazonq/mcp.json", "./.amazonq/mcp.json"], true),
  client("amp", "Amp", "amp.mcpServers", ["~/.config/amp/settings.json", "./.amp/settings.json"], true),
  client("antigravity", "Google Antigravity", "mcpServers", ["~/.gemini/config/mcp_config.json", "./.agents/mcp_config.json"]),
  client("augment", "Augment Code", "mcpServers", ["~/.augment/settings.json"], true),
  client("bob", "IBM Bob", "mcpServers", ["~/.bob/settings/mcp.json", "./.bob/mcp.json"]),
  client("codebuddy", "CodeBuddy", "mcpServers", ["~/.codebuddy/mcp.json"]),
  client("comate", "Baidu Comate", "mcpServers", ["~/.comate/mcp.json", "./.comate/mcp.json"]),
  client("droid", "Factory Droid", "mcpServers", ["~/.factory/mcp.json", "./.factory/mcp.json"]),
  client("firebase-studio", "Firebase Studio", "mcpServers", ["./.idx/mcp.json"]),
  client("forge", "ForgeCode", "mcpServers", ["~/forge/.mcp.json"]),
  client("gitlab-duo", "GitLab Duo", "mcpServers", ["~/.gitlab/duo/mcp.json", "./.gitlab/duo/mcp.json"]),
  client("goose", "Goose", "extensions", ["$config/goose/config.yaml"], true),
  client("gptme", "gptme", "mcp.servers[]", ["~/.config/gptme/config.toml", "./gptme.toml"], true),
  client("grok", "Grok Build", "mcp_servers", ["~/.grok/config.toml", "./.grok/config.toml"], true),
  client("hermes", "Hermes Agent", "mcp_servers", ["~/.hermes/config.yaml"], true),
  client("iflow", "iFlow CLI", "mcpServers", ["~/.iflow/settings.json"], true),
  client("inspector", "MCP Inspector", "mcpServers", ["~/.mcp-inspector/mcp.json"]),
  client("junie", "JetBrains Junie", "mcpServers", ["~/.junie/mcp/mcp.json", "./.junie/mcp/mcp.json"]),
  client("kilo", "Kilo Code", "mcp", ["$config/kilo/kilo.json", "$config/kilo/kilo.jsonc", "./kilo.json", "./kilo.jsonc", "./.kilo/kilo.json", "./.kilo/kilo.jsonc"], true),
  client("kimi", "Kimi Code", "mcpServers", ["~/.kimi-code/mcp.json", "./.kimi-code/mcp.json"]),
  client("kiro", "Kiro", "mcpServers", ["~/.kiro/settings/mcp.json", "./.kiro/settings/mcp.json"]),
  client("kit", "Kit", "mcpServers", ["~/.kit.yml", "./.kit.yml"], true),
  client("kubectl-ai", "kubectl-ai", "servers[]", ["~/.config/kubectl-ai/mcp.yaml"]),
  client("librechat", "LibreChat", "mcpServers", ["./librechat.yaml"], true),
  client("lm-studio", "LM Studio", "mcpServers", ["~/.lmstudio/mcp.json"]),
  client("mcp-agent", "MCP Agent", "mcp.servers", ["./mcp_agent.config.yaml"], true),
  client("mcp-cli", "mcp-cli", "mcpServers", ["~/.mcp_servers.json", "~/.config/mcp/mcp_servers.json"]),
  client("mcphub-nvim", "MCPHub.nvim", "either", ["~/.config/mcphub/servers.json"]),
  client("mcporter", "MCPorter", "mcpServers", ["~/.mcporter/mcporter.json", "~/.mcporter/mcporter.jsonc", "./config/mcporter.json"]),
  client("mcpproxy", "MCPProxy", "mcpServers[]", ["~/.mcpproxy/mcp_config.json"]),
  client("nanobot", "nanobot", "tools.mcpServers", ["~/.nanobot/config.json"], true),
  client("omp", "Oh My Pi", "mcpServers", ["~/.omp/agent/mcp.json", "./.omp/mcp.json"]),
  client("openclaw", "OpenClaw", "mcp.servers", ["~/.openclaw/openclaw.json"], true),
  client("opencode", "OpenCode", "opencode", ["$config/opencode/opencode.json", "$config/opencode/opencode.jsonc", "./opencode.json", "./opencode.jsonc"], true),
  client("openharness", "OpenHarness", "mcp_servers", ["~/.openharness/settings.json"], true),
  client("openmausbot", "OpenMausBot", "mcpServers", ["~/.openmausbot/config.json"], true),
  client("optillm", "OptiLLM", "mcpServers", ["~/.optillm/mcp_config.json"]),
  client("pi", "Pi", "mcpServers", ["~/.pi/agent/mcp.json", "./.pi/mcp.json"]),
  client("picoclaw", "PicoClaw", "tools.mcp.servers", ["~/.picoclaw/config.json"], true),
  client("qoder", "Qoder", "mcpServers", ["~/.qoder/settings.json", "./.qoder/settings.json", "./.qoder/settings.local.json"], true),
  client("qwen-code", "Qwen Code", "mcpServers", ["~/.qwen/settings.json", "./.qwen/settings.json"], true),
  client("tabnine", "Tabnine", "mcpServers", ["~/.tabnine/mcp_servers.json", "./.tabnine/mcp_servers.json"]),
  client("trae", "TRAE", "mcpServers", ["./.trae/mcp.json"]),
  client("trae-agent", "Trae Agent", "mcp_servers", ["./trae_config.yaml"], true),
  client("vibe", "Mistral Vibe", "mcp_servers[]", ["~/.vibe/config.toml", "./.vibe/config.toml"], true),
  client("visual-studio", "Visual Studio", "servers", ["./.vs/mcp.json"]),
  client("warp", "Warp", "mcpServers", ["~/.warp/.mcp.json", "./.warp/.mcp.json"]),
  client("zeroclaw", "ZeroClaw", "mcp.servers[]", ["~/.zeroclaw/config.toml"], true),
  // See docs/clients.md for file locations and the limits of each profile.
  client("5ire", "5ire", "mcpServers", ["$app/5ire/mcp.json"]),
  client("agent-zero", "Agent Zero", "mcpServers", ["./.a0proj/mcp_servers.json"]),
  client("airi", "AIRI", "mcpServers", ["$app/AIRI/mcp.json"]),
  client("android-studio", "Android Studio", "mcpServers", [{ root: "$app/Google", directory: "studio" }]),
  client("anythingllm", "AnythingLLM", "mcpServers", ["$app/anythingllm-desktop/storage/plugins/anythingllm_mcp_servers.json", "./storage/plugins/anythingllm_mcp_servers.json"]),
  client("archon", "Archon", "wrapped-map", [{ root: "./.archon/mcp", directory: "archon" }]),
  client("astrbot", "AstrBot", "mcpServers", ["~/.astrbot/data/mcp_server.json", "./data/mcp_server.json"]),
  client("better-chatbot", "Better Chatbot", "map", ["./.mcp-config.json"]),
  selectedFile(
    "browser-use",
    "Browser Use WebUI",
    "browser-use",
    "Choose the MCP upload (mcpServers or a bare server map) or a saved WebUI settings file. Select the save you want to review."
  ),
  client("chatbox", "Chatbox", "settings.mcp.servers[]", ["$app/xyz.chatboxapp.app/config.json"], true),
  selectedFile(
    "chatwise",
    "ChatWise",
    "mcpServers",
    "Use the mcpServers JSON you prepared for import. It cannot confirm saved autoRun settings or later edits."
  ),
  selectedFile(
    "cherry-studio",
    "Cherry Studio",
    "mcpServers",
    "Export MCP servers as JSON (mcpServers). The export omits activation state and built-in tools."
  ),
  selectedFile(
    "cloudera",
    "Cloudera AI Agent Studio",
    "mcpServers",
    "Use the registration JSON (mcpServers). Values supplied separately by the workflow are outside this file."
  ),
  client("copilot-ide", "GitHub Copilot for JetBrains", "servers", ["$local/github-copilot/intellij/mcp.json"]),
  selectedFile(
    "deepchat",
    "DeepChat",
    "deepchat",
    "Use current MCP JSON (mcpServers), including customHeaders if present. A legacy file can miss edits and the global MCP switch."
  ),
  client("deerflow", "DeerFlow", "mcpServers", ["./extensions_config.json"], true),
  client("dive", "Dive", "mcpServers", ["~/.dive/config/mcp_config.json"]),
  client("eigent", "Eigent", "mcpServers", ["~/.eigent/mcp.json"]),
  client("fastmcp", "FastMCP CLI", "mcpServers", "mcp.json"),
  selectedFile(
    "flowise",
    "Flowise",
    "flowise",
    "Prefer one Custom MCP configuration. A canvas or workspace export also works. A registered server ID alone leaves its settings unknown."
  ),
  client("hive", "Aden Hive", "servers[]", "mcp_servers.json"),
  selectedFile(
    "huggingchat-ui",
    "Hugging Face Chat UI",
    "huggingchat-ui",
    "Save only the MCP_SERVERS JSON array or a list of custom URL entries. Browser selections are outside this file."
  ),
  client("jan", "Jan", "mcpServers", ["$data/Jan/data/mcp_config.json"]),
  client("jetbrains-ai", "JetBrains AI Assistant", "mcpServers", ["./.ai/mcp/mcp.json"]),
  selectedFile(
    "langflow",
    "Langflow",
    "langflow",
    "Use the MCP import JSON (mcpServers, a bare map or one command or URL entry). Masked credentials leave the check incomplete."
  ),
  client("litellm", "LiteLLM", "mcp_servers", ["./litellm_config.yaml"], true),
  llamaCpp,
  selectedFile(
    "lobe",
    "LobeHub",
    "mcpServers",
    "Use MCP import JSON (mcpServers) for the intended user, workspace or agent. Other scopes may differ."
  ),
  selectedFile(
    "maxkb",
    "MaxKB",
    "map",
    "Save the bare remote server map for one app or workflow node. Referenced tools stay unresolved."
  ),
  client("mcpc", "Apify mcpc", "mcpServers", "mcp.json"),
  client("mcphub", "MCPHub", "mcpServers", ["./data/mcp_settings.json"]),
  selectedFile(
    "mcpo",
    "mcpo",
    "mcpServers",
    "Choose the JSON file passed to mcpo --config (mcpServers). A command-only launch may have no file."
  ),
  client("mini-agent", "MiniMax Mini-Agent", "mcpServers", ["~/.mini-agent/config/mcp.json", "./mini_agent/config/mcp.json"]),
  selectedFile(
    "msty",
    "Msty Studio",
    "single",
    "Copy one STDIO / JSON object from Toolbox > Tools. For HTTP, prepare one object with url and optional headers. Review other tools separately."
  ),
  client("nextchat", "NextChat", "mcpServers", ["./app/mcp/mcp_config.json"]),
  client("nomi", "Nomi", "nomi", ["$app/Nomi/extensions/mcp.json"]),
  client("note-gen", "NoteGen", "note-gen", ["$data/com.codexu.NoteGen/store.json"], true),
  client("ollama-bridge", "Ollama MCP Bridge", "mcpServers", ["./bridge_config.json"], true),
  client("open-llm-vtuber", "Open-LLM-VTuber", "mcp_servers", "mcp_servers.json"),
  client("openakita", "OpenAkita", "single", [{ root: "./data/mcp/servers", directory: "openakita" }]),
  client("openclaude", "OpenClaude", "mcpServers", ".mcp.json"),
  client("openexecutive", "Open Executive", "wrapped-map", ["./company/mcp_servers.json"]),
  client("openhands", "OpenHands", "mcpServers", ["~/.openhands/mcp.json"]),
  client("openmanus", "OpenManus", "mcpServers", ["./config/mcp.json"]),
  client("owl", "OWL", "mcpServers", ["./mcp_servers_config.json"]),
  client("qwenpaw", "QwenPaw (CoPaw)", "qwenpaw-card", [{ root: "~/.qwenpaw", directory: "qwenpaw" }]),
  selectedFile(
    "ragflow",
    "RAGFlow",
    "ragflow",
    "Choose an MCP JSON import or export (mcpServers). A download can include tokens hidden in the interface."
  ),
  client("reasonix", "DeepSeek Reasonix", "mcpServers", ".mcp.json"),
  client("rowboat", "Rowboat", "mcpServers", ["~/.rowboat/config/mcp.json"]),
  selectedFile(
    "sim",
    "Sim",
    "sim",
    "Save the remote URL entry or mcpServers map from Edit JSON. The scanner reviews every declared URL."
  ),
  selectedFile(
    "weknora",
    "WeKnora",
    "weknora",
    "Save the remote URL entry or mcpServers map used for import. Saved OAuth state and approvals are outside the file."
  )
];

// node_modules/yaml/browser/dist/nodes/identity.js
var ALIAS = /* @__PURE__ */ Symbol.for("yaml.alias");
var DOC = /* @__PURE__ */ Symbol.for("yaml.document");
var MAP = /* @__PURE__ */ Symbol.for("yaml.map");
var PAIR = /* @__PURE__ */ Symbol.for("yaml.pair");
var SCALAR = /* @__PURE__ */ Symbol.for("yaml.scalar");
var SEQ = /* @__PURE__ */ Symbol.for("yaml.seq");
var NODE_TYPE = /* @__PURE__ */ Symbol.for("yaml.node.type");
var isAlias = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === ALIAS;
var isDocument = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === DOC;
var isMap = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === MAP;
var isPair = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === PAIR;
var isScalar = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SCALAR;
var isSeq = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SEQ;
function isCollection(node) {
  if (node && typeof node === "object")
    switch (node[NODE_TYPE]) {
      case MAP:
      case SEQ:
        return true;
    }
  return false;
}
function isNode(node) {
  if (node && typeof node === "object")
    switch (node[NODE_TYPE]) {
      case ALIAS:
      case MAP:
      case SCALAR:
      case SEQ:
        return true;
    }
  return false;
}
var hasAnchor = (node) => (isScalar(node) || isCollection(node)) && !!node.anchor;

// node_modules/yaml/browser/dist/visit.js
var BREAK = /* @__PURE__ */ Symbol("break visit");
var SKIP = /* @__PURE__ */ Symbol("skip children");
var REMOVE = /* @__PURE__ */ Symbol("remove node");
function visit(node, visitor) {
  const visitor_ = initVisitor(visitor);
  if (isDocument(node)) {
    const cd = visit_(null, node.contents, visitor_, Object.freeze([node]));
    if (cd === REMOVE)
      node.contents = null;
  } else
    visit_(null, node, visitor_, Object.freeze([]));
}
visit.BREAK = BREAK;
visit.SKIP = SKIP;
visit.REMOVE = REMOVE;
function visit_(key, node, visitor, path6) {
  const ctrl = callVisitor(key, node, visitor, path6);
  if (isNode(ctrl) || isPair(ctrl)) {
    replaceNode(key, path6, ctrl);
    return visit_(key, ctrl, visitor, path6);
  }
  if (typeof ctrl !== "symbol") {
    if (isCollection(node)) {
      path6 = Object.freeze(path6.concat(node));
      for (let i = 0; i < node.items.length; ++i) {
        const ci = visit_(i, node.items[i], visitor, path6);
        if (typeof ci === "number")
          i = ci - 1;
        else if (ci === BREAK)
          return BREAK;
        else if (ci === REMOVE) {
          node.items.splice(i, 1);
          i -= 1;
        }
      }
    } else if (isPair(node)) {
      path6 = Object.freeze(path6.concat(node));
      const ck = visit_("key", node.key, visitor, path6);
      if (ck === BREAK)
        return BREAK;
      else if (ck === REMOVE)
        node.key = null;
      const cv = visit_("value", node.value, visitor, path6);
      if (cv === BREAK)
        return BREAK;
      else if (cv === REMOVE)
        node.value = null;
    }
  }
  return ctrl;
}
async function visitAsync(node, visitor) {
  const visitor_ = initVisitor(visitor);
  if (isDocument(node)) {
    const cd = await visitAsync_(null, node.contents, visitor_, Object.freeze([node]));
    if (cd === REMOVE)
      node.contents = null;
  } else
    await visitAsync_(null, node, visitor_, Object.freeze([]));
}
visitAsync.BREAK = BREAK;
visitAsync.SKIP = SKIP;
visitAsync.REMOVE = REMOVE;
async function visitAsync_(key, node, visitor, path6) {
  const ctrl = await callVisitor(key, node, visitor, path6);
  if (isNode(ctrl) || isPair(ctrl)) {
    replaceNode(key, path6, ctrl);
    return visitAsync_(key, ctrl, visitor, path6);
  }
  if (typeof ctrl !== "symbol") {
    if (isCollection(node)) {
      path6 = Object.freeze(path6.concat(node));
      for (let i = 0; i < node.items.length; ++i) {
        const ci = await visitAsync_(i, node.items[i], visitor, path6);
        if (typeof ci === "number")
          i = ci - 1;
        else if (ci === BREAK)
          return BREAK;
        else if (ci === REMOVE) {
          node.items.splice(i, 1);
          i -= 1;
        }
      }
    } else if (isPair(node)) {
      path6 = Object.freeze(path6.concat(node));
      const ck = await visitAsync_("key", node.key, visitor, path6);
      if (ck === BREAK)
        return BREAK;
      else if (ck === REMOVE)
        node.key = null;
      const cv = await visitAsync_("value", node.value, visitor, path6);
      if (cv === BREAK)
        return BREAK;
      else if (cv === REMOVE)
        node.value = null;
    }
  }
  return ctrl;
}
function initVisitor(visitor) {
  if (typeof visitor === "object" && (visitor.Collection || visitor.Node || visitor.Value)) {
    return Object.assign({
      Alias: visitor.Node,
      Map: visitor.Node,
      Scalar: visitor.Node,
      Seq: visitor.Node
    }, visitor.Value && {
      Map: visitor.Value,
      Scalar: visitor.Value,
      Seq: visitor.Value
    }, visitor.Collection && {
      Map: visitor.Collection,
      Seq: visitor.Collection
    }, visitor);
  }
  return visitor;
}
function callVisitor(key, node, visitor, path6) {
  if (typeof visitor === "function")
    return visitor(key, node, path6);
  if (isMap(node))
    return visitor.Map?.(key, node, path6);
  if (isSeq(node))
    return visitor.Seq?.(key, node, path6);
  if (isPair(node))
    return visitor.Pair?.(key, node, path6);
  if (isScalar(node))
    return visitor.Scalar?.(key, node, path6);
  if (isAlias(node))
    return visitor.Alias?.(key, node, path6);
  return void 0;
}
function replaceNode(key, path6, node) {
  const parent = path6[path6.length - 1];
  if (isCollection(parent)) {
    parent.items[key] = node;
  } else if (isPair(parent)) {
    if (key === "key")
      parent.key = node;
    else
      parent.value = node;
  } else if (isDocument(parent)) {
    parent.contents = node;
  } else {
    const pt = isAlias(parent) ? "alias" : "scalar";
    throw new Error(`Cannot replace node with ${pt} parent`);
  }
}

// node_modules/yaml/browser/dist/doc/directives.js
var escapeChars = {
  "!": "%21",
  ",": "%2C",
  "[": "%5B",
  "]": "%5D",
  "{": "%7B",
  "}": "%7D"
};
var escapeTagName = (tn) => tn.replace(/[!,[\]{}]/g, (ch) => escapeChars[ch]);
var Directives = class _Directives {
  constructor(yaml, tags) {
    this.docStart = null;
    this.docEnd = false;
    this.yaml = Object.assign({}, _Directives.defaultYaml, yaml);
    this.tags = Object.assign({}, _Directives.defaultTags, tags);
  }
  clone() {
    const copy = new _Directives(this.yaml, this.tags);
    copy.docStart = this.docStart;
    return copy;
  }
  /**
   * During parsing, get a Directives instance for the current document and
   * update the stream state according to the current version's spec.
   */
  atDocument() {
    const res = new _Directives(this.yaml, this.tags);
    switch (this.yaml.version) {
      case "1.1":
        this.atNextDocument = true;
        break;
      case "1.2":
        this.atNextDocument = false;
        this.yaml = {
          explicit: _Directives.defaultYaml.explicit,
          version: "1.2"
        };
        this.tags = Object.assign({}, _Directives.defaultTags);
        break;
    }
    return res;
  }
  /**
   * @param onError - May be called even if the action was successful
   * @returns `true` on success
   */
  add(line, onError) {
    if (this.atNextDocument) {
      this.yaml = { explicit: _Directives.defaultYaml.explicit, version: "1.1" };
      this.tags = Object.assign({}, _Directives.defaultTags);
      this.atNextDocument = false;
    }
    const parts = line.trim().split(/[ \t]+/);
    const name = parts.shift();
    switch (name) {
      case "%TAG": {
        if (parts.length !== 2) {
          onError(0, "%TAG directive should contain exactly two parts");
          if (parts.length < 2)
            return false;
        }
        const [handle, prefix] = parts;
        this.tags[handle] = prefix;
        return true;
      }
      case "%YAML": {
        this.yaml.explicit = true;
        if (parts.length !== 1) {
          onError(0, "%YAML directive should contain exactly one part");
          return false;
        }
        const [version] = parts;
        if (version === "1.1" || version === "1.2") {
          this.yaml.version = version;
          return true;
        } else {
          const isValid = /^\d+\.\d+$/.test(version);
          onError(6, `Unsupported YAML version ${version}`, isValid);
          return false;
        }
      }
      default:
        onError(0, `Unknown directive ${name}`, true);
        return false;
    }
  }
  /**
   * Resolves a tag, matching handles to those defined in %TAG directives.
   *
   * @returns Resolved tag, which may also be the non-specific tag `'!'` or a
   *   `'!local'` tag, or `null` if unresolvable.
   */
  tagName(source, onError) {
    if (source === "!")
      return "!";
    if (source[0] !== "!") {
      onError(`Not a valid tag: ${source}`);
      return null;
    }
    if (source[1] === "<") {
      const verbatim = source.slice(2, -1);
      if (verbatim === "!" || verbatim === "!!") {
        onError(`Verbatim tags aren't resolved, so ${source} is invalid.`);
        return null;
      }
      if (source[source.length - 1] !== ">")
        onError("Verbatim tags must end with a >");
      return verbatim;
    }
    const [, handle, suffix] = source.match(/^(.*!)([^!]*)$/s);
    if (!suffix)
      onError(`The ${source} tag has no suffix`);
    const prefix = this.tags[handle];
    if (prefix) {
      try {
        return prefix + decodeURIComponent(suffix);
      } catch (error) {
        onError(String(error));
        return null;
      }
    }
    if (handle === "!")
      return source;
    onError(`Could not resolve tag: ${source}`);
    return null;
  }
  /**
   * Given a fully resolved tag, returns its printable string form,
   * taking into account current tag prefixes and defaults.
   */
  tagString(tag) {
    for (const [handle, prefix] of Object.entries(this.tags)) {
      if (tag.startsWith(prefix))
        return handle + escapeTagName(tag.substring(prefix.length));
    }
    return tag[0] === "!" ? tag : `!<${tag}>`;
  }
  toString(doc) {
    const lines = this.yaml.explicit ? [`%YAML ${this.yaml.version || "1.2"}`] : [];
    const tagEntries = Object.entries(this.tags);
    let tagNames;
    if (doc && tagEntries.length > 0 && isNode(doc.contents)) {
      const tags = {};
      visit(doc.contents, (_key, node) => {
        if (isNode(node) && node.tag)
          tags[node.tag] = true;
      });
      tagNames = Object.keys(tags);
    } else
      tagNames = [];
    for (const [handle, prefix] of tagEntries) {
      if (handle === "!!" && prefix === "tag:yaml.org,2002:")
        continue;
      if (!doc || tagNames.some((tn) => tn.startsWith(prefix)))
        lines.push(`%TAG ${handle} ${prefix}`);
    }
    return lines.join("\n");
  }
};
Directives.defaultYaml = { explicit: false, version: "1.2" };
Directives.defaultTags = { "!!": "tag:yaml.org,2002:" };

// node_modules/yaml/browser/dist/doc/anchors.js
function anchorIsValid(anchor) {
  if (/[\x00-\x19\s,[\]{}]/.test(anchor)) {
    const sa = JSON.stringify(anchor);
    const msg = `Anchor must not contain whitespace or control characters: ${sa}`;
    throw new Error(msg);
  }
  return true;
}
function anchorNames(root) {
  const anchors = /* @__PURE__ */ new Set();
  visit(root, {
    Value(_key, node) {
      if (node.anchor)
        anchors.add(node.anchor);
    }
  });
  return anchors;
}
function findNewAnchor(prefix, exclude) {
  for (let i = 1; true; ++i) {
    const name = `${prefix}${i}`;
    if (!exclude.has(name))
      return name;
  }
}
function createNodeAnchors(doc, prefix) {
  const aliasObjects = [];
  const sourceObjects = /* @__PURE__ */ new Map();
  let prevAnchors = null;
  return {
    onAnchor: (source) => {
      aliasObjects.push(source);
      prevAnchors ?? (prevAnchors = anchorNames(doc));
      const anchor = findNewAnchor(prefix, prevAnchors);
      prevAnchors.add(anchor);
      return anchor;
    },
    /**
     * With circular references, the source node is only resolved after all
     * of its child nodes are. This is why anchors are set only after all of
     * the nodes have been created.
     */
    setAnchors: () => {
      for (const source of aliasObjects) {
        const ref = sourceObjects.get(source);
        if (typeof ref === "object" && ref.anchor && (isScalar(ref.node) || isCollection(ref.node))) {
          ref.node.anchor = ref.anchor;
        } else {
          const error = new Error("Failed to resolve repeated object (this should not happen)");
          error.source = source;
          throw error;
        }
      }
    },
    sourceObjects
  };
}

// node_modules/yaml/browser/dist/doc/applyReviver.js
function applyReviver(reviver, obj, key, val) {
  if (val && typeof val === "object") {
    if (Array.isArray(val)) {
      for (let i = 0, len = val.length; i < len; ++i) {
        const v0 = val[i];
        const v1 = applyReviver(reviver, val, String(i), v0);
        if (v1 === void 0)
          delete val[i];
        else if (v1 !== v0)
          val[i] = v1;
      }
    } else if (val instanceof Map) {
      for (const k of Array.from(val.keys())) {
        const v0 = val.get(k);
        const v1 = applyReviver(reviver, val, k, v0);
        if (v1 === void 0)
          val.delete(k);
        else if (v1 !== v0)
          val.set(k, v1);
      }
    } else if (val instanceof Set) {
      for (const v0 of Array.from(val)) {
        const v1 = applyReviver(reviver, val, v0, v0);
        if (v1 === void 0)
          val.delete(v0);
        else if (v1 !== v0) {
          val.delete(v0);
          val.add(v1);
        }
      }
    } else {
      for (const [k, v0] of Object.entries(val)) {
        const v1 = applyReviver(reviver, val, k, v0);
        if (v1 === void 0)
          delete val[k];
        else if (v1 !== v0)
          val[k] = v1;
      }
    }
  }
  return reviver.call(obj, key, val);
}

// node_modules/yaml/browser/dist/nodes/toJS.js
function toJS(value, arg, ctx) {
  if (Array.isArray(value))
    return value.map((v, i) => toJS(v, String(i), ctx));
  if (value && typeof value.toJSON === "function") {
    if (!ctx || !hasAnchor(value))
      return value.toJSON(arg, ctx);
    const data = { aliasCount: 0, count: 1, res: void 0 };
    ctx.anchors.set(value, data);
    ctx.onCreate = (res2) => {
      data.res = res2;
      delete ctx.onCreate;
    };
    const res = value.toJSON(arg, ctx);
    if (ctx.onCreate)
      ctx.onCreate(res);
    return res;
  }
  if (typeof value === "bigint" && !ctx?.keep)
    return Number(value);
  return value;
}

// node_modules/yaml/browser/dist/nodes/Node.js
var NodeBase = class {
  constructor(type) {
    Object.defineProperty(this, NODE_TYPE, { value: type });
  }
  /** Create a copy of this node.  */
  clone() {
    const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
    if (this.range)
      copy.range = this.range.slice();
    return copy;
  }
  /** A plain JavaScript representation of this node. */
  toJS(doc, { mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
    if (!isDocument(doc))
      throw new TypeError("A document argument is required");
    const ctx = {
      anchors: /* @__PURE__ */ new Map(),
      doc,
      keep: true,
      mapAsMap: mapAsMap === true,
      mapKeyWarned: false,
      maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
    };
    const res = toJS(this, "", ctx);
    if (typeof onAnchor === "function")
      for (const { count, res: res2 } of ctx.anchors.values())
        onAnchor(res2, count);
    return typeof reviver === "function" ? applyReviver(reviver, { "": res }, "", res) : res;
  }
};

// node_modules/yaml/browser/dist/nodes/Alias.js
var Alias = class extends NodeBase {
  constructor(source) {
    super(ALIAS);
    this.source = source;
    Object.defineProperty(this, "tag", {
      set() {
        throw new Error("Alias nodes cannot have tags");
      }
    });
  }
  /**
   * Resolve the value of this alias within `doc`, finding the last
   * instance of the `source` anchor before this node.
   */
  resolve(doc, ctx) {
    if (ctx?.maxAliasCount === 0)
      throw new ReferenceError("Alias resolution is disabled");
    let nodes;
    if (ctx?.aliasResolveCache) {
      nodes = ctx.aliasResolveCache;
    } else {
      nodes = [];
      visit(doc, {
        Node: (_key, node) => {
          if (isAlias(node) || hasAnchor(node))
            nodes.push(node);
        }
      });
      if (ctx)
        ctx.aliasResolveCache = nodes;
    }
    let found = void 0;
    for (const node of nodes) {
      if (node === this)
        break;
      if (node.anchor === this.source)
        found = node;
    }
    if (found && ctx) {
      const { anchors, doc: doc2, maxAliasCount } = ctx;
      let data = anchors.get(found);
      if (!data) {
        toJS(found, null, ctx);
        data = anchors.get(found);
      }
      if (data?.res === void 0) {
        const msg = "This should not happen: Alias anchor was not resolved?";
        throw new ReferenceError(msg);
      }
      if (maxAliasCount >= 0) {
        data.count += 1;
        if (data.aliasCount === 0)
          data.aliasCount = getAliasCount(doc2, found, anchors);
        if (data.count * data.aliasCount > maxAliasCount) {
          const msg = "Excessive alias count indicates a resource exhaustion attack";
          throw new ReferenceError(msg);
        }
      }
    }
    return found;
  }
  toJSON(_arg, ctx) {
    if (!ctx)
      return { source: this.source };
    const source = this.resolve(ctx.doc, ctx);
    if (!source) {
      const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
      throw new ReferenceError(msg);
    }
    return ctx.anchors.get(source).res;
  }
  toString(ctx, _onComment, _onChompKeep) {
    const src = `*${this.source}`;
    if (ctx) {
      anchorIsValid(this.source);
      if (ctx.options.verifyAliasOrder && !ctx.anchors.has(this.source)) {
        const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
        throw new Error(msg);
      }
      if (ctx.implicitKey)
        return `${src} `;
    }
    return src;
  }
};
function getAliasCount(doc, node, anchors) {
  if (isAlias(node)) {
    const source = node.resolve(doc);
    const anchor = anchors && source && anchors.get(source);
    return anchor ? anchor.count * anchor.aliasCount : 0;
  } else if (isCollection(node)) {
    let count = 0;
    for (const item of node.items) {
      const c = getAliasCount(doc, item, anchors);
      if (c > count)
        count = c;
    }
    return count;
  } else if (isPair(node)) {
    const kc = getAliasCount(doc, node.key, anchors);
    const vc = getAliasCount(doc, node.value, anchors);
    return Math.max(kc, vc);
  }
  return 1;
}

// node_modules/yaml/browser/dist/nodes/Scalar.js
var isScalarValue = (value) => !value || typeof value !== "function" && typeof value !== "object";
var Scalar = class extends NodeBase {
  constructor(value) {
    super(SCALAR);
    this.value = value;
  }
  toJSON(arg, ctx) {
    return ctx?.keep ? this.value : toJS(this.value, arg, ctx);
  }
  toString() {
    return String(this.value);
  }
};
Scalar.BLOCK_FOLDED = "BLOCK_FOLDED";
Scalar.BLOCK_LITERAL = "BLOCK_LITERAL";
Scalar.PLAIN = "PLAIN";
Scalar.QUOTE_DOUBLE = "QUOTE_DOUBLE";
Scalar.QUOTE_SINGLE = "QUOTE_SINGLE";

// node_modules/yaml/browser/dist/doc/createNode.js
var defaultTagPrefix = "tag:yaml.org,2002:";
function findTagObject(value, tagName, tags) {
  if (tagName) {
    const match = tags.filter((t) => t.tag === tagName);
    const tagObj = match.find((t) => !t.format) ?? match[0];
    if (!tagObj)
      throw new Error(`Tag ${tagName} not found`);
    return tagObj;
  }
  return tags.find((t) => t.identify?.(value) && !t.format);
}
function createNode(value, tagName, ctx) {
  if (isDocument(value))
    value = value.contents;
  if (isNode(value))
    return value;
  if (isPair(value)) {
    const map2 = ctx.schema[MAP].createNode?.(ctx.schema, null, ctx);
    map2.items.push(value);
    return map2;
  }
  if (value instanceof String || value instanceof Number || value instanceof Boolean || typeof BigInt !== "undefined" && value instanceof BigInt) {
    value = value.valueOf();
  }
  const { aliasDuplicateObjects, onAnchor, onTagObj, schema: schema4, sourceObjects } = ctx;
  let ref = void 0;
  if (aliasDuplicateObjects && value && typeof value === "object") {
    ref = sourceObjects.get(value);
    if (ref) {
      ref.anchor ?? (ref.anchor = onAnchor(value));
      return new Alias(ref.anchor);
    } else {
      ref = { anchor: null, node: null };
      sourceObjects.set(value, ref);
    }
  }
  if (tagName?.startsWith("!!"))
    tagName = defaultTagPrefix + tagName.slice(2);
  let tagObj = findTagObject(value, tagName, schema4.tags);
  if (!tagObj) {
    if (value && typeof value.toJSON === "function") {
      value = value.toJSON();
    }
    if (!value || typeof value !== "object") {
      const node2 = new Scalar(value);
      if (ref)
        ref.node = node2;
      return node2;
    }
    tagObj = value instanceof Map ? schema4[MAP] : Symbol.iterator in Object(value) ? schema4[SEQ] : schema4[MAP];
  }
  if (onTagObj) {
    onTagObj(tagObj);
    delete ctx.onTagObj;
  }
  const node = tagObj?.createNode ? tagObj.createNode(ctx.schema, value, ctx) : typeof tagObj?.nodeClass?.from === "function" ? tagObj.nodeClass.from(ctx.schema, value, ctx) : new Scalar(value);
  if (tagName)
    node.tag = tagName;
  else if (!tagObj.default)
    node.tag = tagObj.tag;
  if (ref)
    ref.node = node;
  return node;
}

// node_modules/yaml/browser/dist/nodes/Collection.js
function collectionFromPath(schema4, path6, value) {
  let v = value;
  for (let i = path6.length - 1; i >= 0; --i) {
    const k = path6[i];
    if (typeof k === "number" && Number.isInteger(k) && k >= 0) {
      const a = [];
      a[k] = v;
      v = a;
    } else {
      v = /* @__PURE__ */ new Map([[k, v]]);
    }
  }
  return createNode(v, void 0, {
    aliasDuplicateObjects: false,
    keepUndefined: false,
    onAnchor: () => {
      throw new Error("This should not happen, please report a bug.");
    },
    schema: schema4,
    sourceObjects: /* @__PURE__ */ new Map()
  });
}
var isEmptyPath = (path6) => path6 == null || typeof path6 === "object" && !!path6[Symbol.iterator]().next().done;
var Collection = class extends NodeBase {
  constructor(type, schema4) {
    super(type);
    Object.defineProperty(this, "schema", {
      value: schema4,
      configurable: true,
      enumerable: false,
      writable: true
    });
  }
  /**
   * Create a copy of this collection.
   *
   * @param schema - If defined, overwrites the original's schema
   */
  clone(schema4) {
    const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
    if (schema4)
      copy.schema = schema4;
    copy.items = copy.items.map((it) => isNode(it) || isPair(it) ? it.clone(schema4) : it);
    if (this.range)
      copy.range = this.range.slice();
    return copy;
  }
  /**
   * Adds a value to the collection. For `!!map` and `!!omap` the value must
   * be a Pair instance or a `{ key, value }` object, which may not have a key
   * that already exists in the map.
   */
  addIn(path6, value) {
    if (isEmptyPath(path6))
      this.add(value);
    else {
      const [key, ...rest] = path6;
      const node = this.get(key, true);
      if (isCollection(node))
        node.addIn(rest, value);
      else if (node === void 0 && this.schema)
        this.set(key, collectionFromPath(this.schema, rest, value));
      else
        throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
    }
  }
  /**
   * Removes a value from the collection.
   * @returns `true` if the item was found and removed.
   */
  deleteIn(path6) {
    const [key, ...rest] = path6;
    if (rest.length === 0)
      return this.delete(key);
    const node = this.get(key, true);
    if (isCollection(node))
      return node.deleteIn(rest);
    else
      throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
  }
  /**
   * Returns item at `key`, or `undefined` if not found. By default unwraps
   * scalar values from their surrounding node; to disable set `keepScalar` to
   * `true` (collections are always returned intact).
   */
  getIn(path6, keepScalar) {
    const [key, ...rest] = path6;
    const node = this.get(key, true);
    if (rest.length === 0)
      return !keepScalar && isScalar(node) ? node.value : node;
    else
      return isCollection(node) ? node.getIn(rest, keepScalar) : void 0;
  }
  hasAllNullValues(allowScalar) {
    return this.items.every((node) => {
      if (!isPair(node))
        return false;
      const n = node.value;
      return n == null || allowScalar && isScalar(n) && n.value == null && !n.commentBefore && !n.comment && !n.tag;
    });
  }
  /**
   * Checks if the collection includes a value with the key `key`.
   */
  hasIn(path6) {
    const [key, ...rest] = path6;
    if (rest.length === 0)
      return this.has(key);
    const node = this.get(key, true);
    return isCollection(node) ? node.hasIn(rest) : false;
  }
  /**
   * Sets a value in this collection. For `!!set`, `value` needs to be a
   * boolean to add/remove the item from the set.
   */
  setIn(path6, value) {
    const [key, ...rest] = path6;
    if (rest.length === 0) {
      this.set(key, value);
    } else {
      const node = this.get(key, true);
      if (isCollection(node))
        node.setIn(rest, value);
      else if (node === void 0 && this.schema)
        this.set(key, collectionFromPath(this.schema, rest, value));
      else
        throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
    }
  }
};

// node_modules/yaml/browser/dist/stringify/stringifyComment.js
var stringifyComment = (str) => str.replace(/^(?!$)(?: $)?/gm, "#");
function indentComment(comment, indent) {
  if (/^\n+$/.test(comment))
    return comment.substring(1);
  return indent ? comment.replace(/^(?! *$)/gm, indent) : comment;
}
var lineComment = (str, indent, comment) => str.endsWith("\n") ? indentComment(comment, indent) : comment.includes("\n") ? "\n" + indentComment(comment, indent) : (str.endsWith(" ") ? "" : " ") + comment;

// node_modules/yaml/browser/dist/stringify/foldFlowLines.js
var FOLD_FLOW = "flow";
var FOLD_BLOCK = "block";
var FOLD_QUOTED = "quoted";
function foldFlowLines(text, indent, mode = "flow", { indentAtStart, lineWidth = 80, minContentWidth = 20, onFold, onOverflow } = {}) {
  if (!lineWidth || lineWidth < 0)
    return text;
  if (lineWidth < minContentWidth)
    minContentWidth = 0;
  const endStep = Math.max(1 + minContentWidth, 1 + lineWidth - indent.length);
  if (text.length <= endStep)
    return text;
  const folds = [];
  const escapedFolds = {};
  let end = lineWidth - indent.length;
  if (typeof indentAtStart === "number") {
    if (indentAtStart > lineWidth - Math.max(2, minContentWidth))
      folds.push(0);
    else
      end = lineWidth - indentAtStart;
  }
  let split = void 0;
  let prev = void 0;
  let overflow = false;
  let i = -1;
  let escStart = -1;
  let escEnd = -1;
  if (mode === FOLD_BLOCK) {
    i = consumeMoreIndentedLines(text, i, indent.length);
    if (i !== -1)
      end = i + endStep;
  }
  for (let ch; ch = text[i += 1]; ) {
    if (mode === FOLD_QUOTED && ch === "\\") {
      escStart = i;
      switch (text[i + 1]) {
        case "x":
          i += 3;
          break;
        case "u":
          i += 5;
          break;
        case "U":
          i += 9;
          break;
        default:
          i += 1;
      }
      escEnd = i;
    }
    if (ch === "\n") {
      if (mode === FOLD_BLOCK)
        i = consumeMoreIndentedLines(text, i, indent.length);
      end = i + indent.length + endStep;
      split = void 0;
    } else {
      if (ch === " " && prev && prev !== " " && prev !== "\n" && prev !== "	") {
        const next = text[i + 1];
        if (next && next !== " " && next !== "\n" && next !== "	")
          split = i;
      }
      if (i >= end) {
        if (split) {
          folds.push(split);
          end = split + endStep;
          split = void 0;
        } else if (mode === FOLD_QUOTED) {
          while (prev === " " || prev === "	") {
            prev = ch;
            ch = text[i += 1];
            overflow = true;
          }
          const j = i > escEnd + 1 ? i - 2 : escStart - 1;
          if (escapedFolds[j])
            return text;
          folds.push(j);
          escapedFolds[j] = true;
          end = j + endStep;
          split = void 0;
        } else {
          overflow = true;
        }
      }
    }
    prev = ch;
  }
  if (overflow && onOverflow)
    onOverflow();
  if (folds.length === 0)
    return text;
  if (onFold)
    onFold();
  let res = text.slice(0, folds[0]);
  for (let i2 = 0; i2 < folds.length; ++i2) {
    const fold = folds[i2];
    const end2 = folds[i2 + 1] || text.length;
    if (fold === 0)
      res = `
${indent}${text.slice(0, end2)}`;
    else {
      if (mode === FOLD_QUOTED && escapedFolds[fold])
        res += `${text[fold]}\\`;
      res += `
${indent}${text.slice(fold + 1, end2)}`;
    }
  }
  return res;
}
function consumeMoreIndentedLines(text, i, indent) {
  let end = i;
  let start = i + 1;
  let ch = text[start];
  while (ch === " " || ch === "	") {
    if (i < start + indent) {
      ch = text[++i];
    } else {
      do {
        ch = text[++i];
      } while (ch && ch !== "\n");
      end = i;
      start = i + 1;
      ch = text[start];
    }
  }
  return end;
}

// node_modules/yaml/browser/dist/stringify/stringifyString.js
var getFoldOptions = (ctx, isBlock2) => ({
  indentAtStart: isBlock2 ? ctx.indent.length : ctx.indentAtStart,
  lineWidth: ctx.options.lineWidth,
  minContentWidth: ctx.options.minContentWidth
});
var containsDocumentMarker = (str) => /^(%|---|\.\.\.)/m.test(str);
function lineLengthOverLimit(str, lineWidth, indentLength) {
  if (!lineWidth || lineWidth < 0)
    return false;
  const limit = lineWidth - indentLength;
  const strLen = str.length;
  if (strLen <= limit)
    return false;
  for (let i = 0, start = 0; i < strLen; ++i) {
    if (str[i] === "\n") {
      if (i - start > limit)
        return true;
      start = i + 1;
      if (strLen - start <= limit)
        return false;
    }
  }
  return true;
}
function doubleQuotedString(value, ctx) {
  const json = JSON.stringify(value);
  if (ctx.options.doubleQuotedAsJSON)
    return json;
  const { implicitKey } = ctx;
  const minMultiLineLength = ctx.options.doubleQuotedMinMultiLineLength;
  const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
  let str = "";
  let start = 0;
  for (let i = 0, ch = json[i]; ch; ch = json[++i]) {
    if (ch === " " && json[i + 1] === "\\" && json[i + 2] === "n") {
      str += json.slice(start, i) + "\\ ";
      i += 1;
      start = i;
      ch = "\\";
    }
    if (ch === "\\")
      switch (json[i + 1]) {
        case "u":
          {
            str += json.slice(start, i);
            const code = json.substr(i + 2, 4);
            switch (code) {
              case "0000":
                str += "\\0";
                break;
              case "0007":
                str += "\\a";
                break;
              case "000b":
                str += "\\v";
                break;
              case "001b":
                str += "\\e";
                break;
              case "0085":
                str += "\\N";
                break;
              case "00a0":
                str += "\\_";
                break;
              case "2028":
                str += "\\L";
                break;
              case "2029":
                str += "\\P";
                break;
              default:
                if (code.substr(0, 2) === "00")
                  str += "\\x" + code.substr(2);
                else
                  str += json.substr(i, 6);
            }
            i += 5;
            start = i + 1;
          }
          break;
        case "n":
          if (implicitKey || json[i + 2] === '"' || json.length < minMultiLineLength) {
            i += 1;
          } else {
            str += json.slice(start, i) + "\n\n";
            while (json[i + 2] === "\\" && json[i + 3] === "n" && json[i + 4] !== '"') {
              str += "\n";
              i += 2;
            }
            str += indent;
            if (json[i + 2] === " ")
              str += "\\";
            i += 1;
            start = i + 1;
          }
          break;
        default:
          i += 1;
      }
  }
  str = start ? str + json.slice(start) : json;
  return implicitKey ? str : foldFlowLines(str, indent, FOLD_QUOTED, getFoldOptions(ctx, false));
}
function singleQuotedString(value, ctx) {
  if (ctx.options.singleQuote === false || ctx.implicitKey && value.includes("\n") || /[ \t]\n|\n[ \t]/.test(value))
    return doubleQuotedString(value, ctx);
  const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
  const res = "'" + value.replace(/'/g, "''").replace(/\n+/g, `$&
${indent}`) + "'";
  return ctx.implicitKey ? res : foldFlowLines(res, indent, FOLD_FLOW, getFoldOptions(ctx, false));
}
function quotedString(value, ctx) {
  const { singleQuote } = ctx.options;
  let qs;
  if (singleQuote === false)
    qs = doubleQuotedString;
  else {
    const hasDouble = value.includes('"');
    const hasSingle = value.includes("'");
    if (hasDouble && !hasSingle)
      qs = singleQuotedString;
    else if (hasSingle && !hasDouble)
      qs = doubleQuotedString;
    else
      qs = singleQuote ? singleQuotedString : doubleQuotedString;
  }
  return qs(value, ctx);
}
var blockEndNewlines;
try {
  blockEndNewlines = new RegExp("(^|(?<!\n))\n+(?!\n|$)", "g");
} catch {
  blockEndNewlines = /\n+(?!\n|$)/g;
}
function blockString({ comment, type, value }, ctx, onComment, onChompKeep) {
  const { blockQuote, commentString, lineWidth } = ctx.options;
  if (!blockQuote || /\n[\t ]+$/.test(value)) {
    return quotedString(value, ctx);
  }
  const indent = ctx.indent || (ctx.forceBlockIndent || containsDocumentMarker(value) ? "  " : "");
  const literal = blockQuote === "literal" ? true : blockQuote === "folded" || type === Scalar.BLOCK_FOLDED ? false : type === Scalar.BLOCK_LITERAL ? true : !lineLengthOverLimit(value, lineWidth, indent.length);
  if (!value)
    return literal ? "|\n" : ">\n";
  let chomp;
  let endStart;
  for (endStart = value.length; endStart > 0; --endStart) {
    const ch = value[endStart - 1];
    if (ch !== "\n" && ch !== "	" && ch !== " ")
      break;
  }
  let end = value.substring(endStart);
  const endNlPos = end.indexOf("\n");
  if (endNlPos === -1) {
    chomp = "-";
  } else if (value === end || endNlPos !== end.length - 1) {
    chomp = "+";
    if (onChompKeep)
      onChompKeep();
  } else {
    chomp = "";
  }
  if (end) {
    value = value.slice(0, -end.length);
    if (end[end.length - 1] === "\n")
      end = end.slice(0, -1);
    end = end.replace(blockEndNewlines, `$&${indent}`);
  }
  let startWithSpace = false;
  let startEnd;
  let startNlPos = -1;
  for (startEnd = 0; startEnd < value.length; ++startEnd) {
    const ch = value[startEnd];
    if (ch === " ")
      startWithSpace = true;
    else if (ch === "\n")
      startNlPos = startEnd;
    else
      break;
  }
  let start = value.substring(0, startNlPos < startEnd ? startNlPos + 1 : startEnd);
  if (start) {
    value = value.substring(start.length);
    start = start.replace(/\n+/g, `$&${indent}`);
  }
  const indentSize = indent ? "2" : "1";
  let header = (startWithSpace ? indentSize : "") + chomp;
  if (comment) {
    header += " " + commentString(comment.replace(/ ?[\r\n]+/g, " "));
    if (onComment)
      onComment();
  }
  if (!literal) {
    const foldedValue = value.replace(/\n+/g, "\n$&").replace(/(?:^|\n)([\t ].*)(?:([\n\t ]*)\n(?![\n\t ]))?/g, "$1$2").replace(/\n+/g, `$&${indent}`);
    let literalFallback = false;
    const foldOptions = getFoldOptions(ctx, true);
    if (blockQuote !== "folded" && type !== Scalar.BLOCK_FOLDED) {
      foldOptions.onOverflow = () => {
        literalFallback = true;
      };
    }
    const body = foldFlowLines(`${start}${foldedValue}${end}`, indent, FOLD_BLOCK, foldOptions);
    if (!literalFallback)
      return `>${header}
${indent}${body}`;
  }
  value = value.replace(/\n+/g, `$&${indent}`);
  return `|${header}
${indent}${start}${value}${end}`;
}
function plainString(item, ctx, onComment, onChompKeep) {
  const { type, value } = item;
  const { actualString, implicitKey, indent, indentStep, inFlow } = ctx;
  if (implicitKey && value.includes("\n") || inFlow && /[[\]{},]/.test(value)) {
    return quotedString(value, ctx);
  }
  if (/^[\n\t ,[\]{}#&*!|>'"%@`]|^[?-]$|^[?-][ \t]|[\n:][ \t]|[ \t]\n|[\n\t ]#|[\n\t :]$/.test(value)) {
    return implicitKey || inFlow || !value.includes("\n") ? quotedString(value, ctx) : blockString(item, ctx, onComment, onChompKeep);
  }
  if (!implicitKey && !inFlow && type !== Scalar.PLAIN && value.includes("\n")) {
    return blockString(item, ctx, onComment, onChompKeep);
  }
  if (containsDocumentMarker(value)) {
    if (indent === "") {
      ctx.forceBlockIndent = true;
      return blockString(item, ctx, onComment, onChompKeep);
    } else if (implicitKey && indent === indentStep) {
      return quotedString(value, ctx);
    }
  }
  const str = value.replace(/\n+/g, `$&
${indent}`);
  if (actualString) {
    const test = (tag) => tag.default && tag.tag !== "tag:yaml.org,2002:str" && tag.test?.test(str);
    const { compat, tags } = ctx.doc.schema;
    if (tags.some(test) || compat?.some(test))
      return quotedString(value, ctx);
  }
  return implicitKey ? str : foldFlowLines(str, indent, FOLD_FLOW, getFoldOptions(ctx, false));
}
function stringifyString(item, ctx, onComment, onChompKeep) {
  const { implicitKey, inFlow } = ctx;
  const ss = typeof item.value === "string" ? item : Object.assign({}, item, { value: String(item.value) });
  let { type } = item;
  if (type !== Scalar.QUOTE_DOUBLE) {
    if (/[\x00-\x08\x0b-\x1f\x7f-\x9f\u{D800}-\u{DFFF}]/u.test(ss.value))
      type = Scalar.QUOTE_DOUBLE;
  }
  const _stringify = (_type) => {
    switch (_type) {
      case Scalar.BLOCK_FOLDED:
      case Scalar.BLOCK_LITERAL:
        return implicitKey || inFlow ? quotedString(ss.value, ctx) : blockString(ss, ctx, onComment, onChompKeep);
      case Scalar.QUOTE_DOUBLE:
        return doubleQuotedString(ss.value, ctx);
      case Scalar.QUOTE_SINGLE:
        return singleQuotedString(ss.value, ctx);
      case Scalar.PLAIN:
        return plainString(ss, ctx, onComment, onChompKeep);
      default:
        return null;
    }
  };
  let res = _stringify(type);
  if (res === null) {
    const { defaultKeyType, defaultStringType } = ctx.options;
    const t = implicitKey && defaultKeyType || defaultStringType;
    res = _stringify(t);
    if (res === null)
      throw new Error(`Unsupported default string type ${t}`);
  }
  return res;
}

// node_modules/yaml/browser/dist/stringify/stringify.js
function createStringifyContext(doc, options) {
  const opt = Object.assign({
    blockQuote: true,
    commentString: stringifyComment,
    defaultKeyType: null,
    defaultStringType: "PLAIN",
    directives: null,
    doubleQuotedAsJSON: false,
    doubleQuotedMinMultiLineLength: 40,
    falseStr: "false",
    flowCollectionPadding: true,
    indentSeq: true,
    lineWidth: 80,
    minContentWidth: 20,
    nullStr: "null",
    simpleKeys: false,
    singleQuote: null,
    trailingComma: false,
    trueStr: "true",
    verifyAliasOrder: true
  }, doc.schema.toStringOptions, options);
  let inFlow;
  switch (opt.collectionStyle) {
    case "block":
      inFlow = false;
      break;
    case "flow":
      inFlow = true;
      break;
    default:
      inFlow = null;
  }
  return {
    anchors: /* @__PURE__ */ new Set(),
    doc,
    flowCollectionPadding: opt.flowCollectionPadding ? " " : "",
    indent: "",
    indentStep: typeof opt.indent === "number" ? " ".repeat(opt.indent) : "  ",
    inFlow,
    options: opt
  };
}
function getTagObject(tags, item) {
  if (item.tag) {
    const match = tags.filter((t) => t.tag === item.tag);
    if (match.length > 0)
      return match.find((t) => t.format === item.format) ?? match[0];
  }
  let tagObj = void 0;
  let obj;
  if (isScalar(item)) {
    obj = item.value;
    let match = tags.filter((t) => t.identify?.(obj));
    if (match.length > 1) {
      const testMatch = match.filter((t) => t.test);
      if (testMatch.length > 0)
        match = testMatch;
    }
    tagObj = match.find((t) => t.format === item.format) ?? match.find((t) => !t.format);
  } else {
    obj = item;
    tagObj = tags.find((t) => t.nodeClass && obj instanceof t.nodeClass);
  }
  if (!tagObj) {
    const name = obj?.constructor?.name ?? (obj === null ? "null" : typeof obj);
    throw new Error(`Tag not resolved for ${name} value`);
  }
  return tagObj;
}
function stringifyProps(node, tagObj, { anchors, doc }) {
  if (!doc.directives)
    return "";
  const props = [];
  const anchor = (isScalar(node) || isCollection(node)) && node.anchor;
  if (anchor && anchorIsValid(anchor)) {
    anchors.add(anchor);
    props.push(`&${anchor}`);
  }
  const tag = node.tag ?? (tagObj.default ? null : tagObj.tag);
  if (tag)
    props.push(doc.directives.tagString(tag));
  return props.join(" ");
}
function stringify(item, ctx, onComment, onChompKeep) {
  if (isPair(item))
    return item.toString(ctx, onComment, onChompKeep);
  if (isAlias(item)) {
    if (ctx.doc.directives)
      return item.toString(ctx);
    if (ctx.resolvedAliases?.has(item)) {
      throw new TypeError(`Cannot stringify circular structure without alias nodes`);
    } else {
      if (ctx.resolvedAliases)
        ctx.resolvedAliases.add(item);
      else
        ctx.resolvedAliases = /* @__PURE__ */ new Set([item]);
      item = item.resolve(ctx.doc);
    }
  }
  let tagObj = void 0;
  const node = isNode(item) ? item : ctx.doc.createNode(item, { onTagObj: (o) => tagObj = o });
  tagObj ?? (tagObj = getTagObject(ctx.doc.schema.tags, node));
  const props = stringifyProps(node, tagObj, ctx);
  if (props.length > 0)
    ctx.indentAtStart = (ctx.indentAtStart ?? 0) + props.length + 1;
  const str = typeof tagObj.stringify === "function" ? tagObj.stringify(node, ctx, onComment, onChompKeep) : isScalar(node) ? stringifyString(node, ctx, onComment, onChompKeep) : node.toString(ctx, onComment, onChompKeep);
  if (!props)
    return str;
  return isScalar(node) || str[0] === "{" || str[0] === "[" ? `${props} ${str}` : `${props}
${ctx.indent}${str}`;
}

// node_modules/yaml/browser/dist/stringify/stringifyPair.js
function stringifyPair({ key, value }, ctx, onComment, onChompKeep) {
  const { allNullValues, doc, indent, indentStep, options: { commentString, indentSeq, simpleKeys } } = ctx;
  let keyComment = isNode(key) && key.comment || null;
  if (simpleKeys) {
    if (keyComment) {
      throw new Error("With simple keys, key nodes cannot have comments");
    }
    if (isCollection(key) || !isNode(key) && typeof key === "object") {
      const msg = "With simple keys, collection cannot be used as a key value";
      throw new Error(msg);
    }
  }
  let explicitKey = !simpleKeys && (!key || keyComment && value == null && !ctx.inFlow || isCollection(key) || (isScalar(key) ? key.type === Scalar.BLOCK_FOLDED || key.type === Scalar.BLOCK_LITERAL : typeof key === "object"));
  ctx = Object.assign({}, ctx, {
    allNullValues: false,
    implicitKey: !explicitKey && (simpleKeys || !allNullValues),
    indent: indent + indentStep
  });
  let keyCommentDone = false;
  let chompKeep = false;
  let str = stringify(key, ctx, () => keyCommentDone = true, () => chompKeep = true);
  if (!explicitKey && !ctx.inFlow && str.length > 1024) {
    if (simpleKeys)
      throw new Error("With simple keys, single line scalar must not span more than 1024 characters");
    explicitKey = true;
  }
  if (ctx.inFlow) {
    if (allNullValues || value == null) {
      if (keyCommentDone && onComment)
        onComment();
      return str === "" ? "?" : explicitKey ? `? ${str}` : str;
    }
  } else if (allNullValues && !simpleKeys || value == null && explicitKey) {
    str = `? ${str}`;
    if (keyComment && !keyCommentDone) {
      str += lineComment(str, ctx.indent, commentString(keyComment));
    } else if (chompKeep && onChompKeep)
      onChompKeep();
    return str;
  }
  if (keyCommentDone)
    keyComment = null;
  if (explicitKey) {
    if (keyComment)
      str += lineComment(str, ctx.indent, commentString(keyComment));
    str = `? ${str}
${indent}:`;
  } else {
    str = `${str}:`;
    if (keyComment)
      str += lineComment(str, ctx.indent, commentString(keyComment));
  }
  let vsb, vcb, valueComment;
  if (isNode(value)) {
    vsb = !!value.spaceBefore;
    vcb = value.commentBefore;
    valueComment = value.comment;
  } else {
    vsb = false;
    vcb = null;
    valueComment = null;
    if (value && typeof value === "object")
      value = doc.createNode(value);
  }
  ctx.implicitKey = false;
  if (!explicitKey && !keyComment && isScalar(value))
    ctx.indentAtStart = str.length + 1;
  chompKeep = false;
  if (!indentSeq && indentStep.length >= 2 && !ctx.inFlow && !explicitKey && isSeq(value) && !value.flow && !value.tag && !value.anchor) {
    ctx.indent = ctx.indent.substring(2);
  }
  let valueCommentDone = false;
  const valueStr = stringify(value, ctx, () => valueCommentDone = true, () => chompKeep = true);
  let ws = " ";
  if (keyComment || vsb || vcb) {
    ws = vsb ? "\n" : "";
    if (vcb) {
      const cs = commentString(vcb);
      ws += `
${indentComment(cs, ctx.indent)}`;
    }
    if (valueStr === "" && !ctx.inFlow) {
      if (ws === "\n" && valueComment)
        ws = "\n\n";
    } else {
      ws += `
${ctx.indent}`;
    }
  } else if (!explicitKey && isCollection(value)) {
    const vs0 = valueStr[0];
    const nl0 = valueStr.indexOf("\n");
    const hasNewline = nl0 !== -1;
    const flow = ctx.inFlow ?? value.flow ?? value.items.length === 0;
    if (hasNewline || !flow) {
      let hasPropsLine = false;
      if (hasNewline && (vs0 === "&" || vs0 === "!")) {
        let sp0 = valueStr.indexOf(" ");
        if (vs0 === "&" && sp0 !== -1 && sp0 < nl0 && valueStr[sp0 + 1] === "!") {
          sp0 = valueStr.indexOf(" ", sp0 + 1);
        }
        if (sp0 === -1 || nl0 < sp0)
          hasPropsLine = true;
      }
      if (!hasPropsLine)
        ws = `
${ctx.indent}`;
    }
  } else if (valueStr === "" || valueStr[0] === "\n") {
    ws = "";
  }
  str += ws + valueStr;
  if (ctx.inFlow) {
    if (valueCommentDone && onComment)
      onComment();
  } else if (valueComment && !valueCommentDone) {
    str += lineComment(str, ctx.indent, commentString(valueComment));
  } else if (chompKeep && onChompKeep) {
    onChompKeep();
  }
  return str;
}

// node_modules/yaml/browser/dist/log.js
function warn(logLevel, warning) {
  if (logLevel === "debug" || logLevel === "warn") {
    console.warn(warning);
  }
}

// node_modules/yaml/browser/dist/schema/yaml-1.1/merge.js
var MERGE_KEY = "<<";
var merge = {
  identify: (value) => value === MERGE_KEY || typeof value === "symbol" && value.description === MERGE_KEY,
  default: "key",
  tag: "tag:yaml.org,2002:merge",
  test: /^<<$/,
  resolve: () => Object.assign(new Scalar(Symbol(MERGE_KEY)), {
    addToJSMap: addMergeToJSMap
  }),
  stringify: () => MERGE_KEY
};
var isMergeKey = (ctx, key) => (merge.identify(key) || isScalar(key) && (!key.type || key.type === Scalar.PLAIN) && merge.identify(key.value)) && ctx?.doc.schema.tags.some((tag) => tag.tag === merge.tag && tag.default);
function addMergeToJSMap(ctx, map2, value) {
  const source = resolveAliasValue(ctx, value);
  if (isSeq(source))
    for (const it of source.items)
      mergeValue(ctx, map2, it);
  else if (Array.isArray(source))
    for (const it of source)
      mergeValue(ctx, map2, it);
  else
    mergeValue(ctx, map2, source);
}
function mergeValue(ctx, map2, value) {
  const source = resolveAliasValue(ctx, value);
  if (!isMap(source))
    throw new Error("Merge sources must be maps or map aliases");
  const srcMap = source.toJSON(null, ctx, Map);
  for (const [key, value2] of srcMap) {
    if (map2 instanceof Map) {
      if (!map2.has(key))
        map2.set(key, value2);
    } else if (map2 instanceof Set) {
      map2.add(key);
    } else if (!Object.prototype.hasOwnProperty.call(map2, key)) {
      Object.defineProperty(map2, key, {
        value: value2,
        writable: true,
        enumerable: true,
        configurable: true
      });
    }
  }
  return map2;
}
function resolveAliasValue(ctx, value) {
  return ctx && isAlias(value) ? value.resolve(ctx.doc, ctx) : value;
}

// node_modules/yaml/browser/dist/nodes/addPairToJSMap.js
function addPairToJSMap(ctx, map2, { key, value }) {
  if (isNode(key) && key.addToJSMap)
    key.addToJSMap(ctx, map2, value);
  else if (isMergeKey(ctx, key))
    addMergeToJSMap(ctx, map2, value);
  else {
    const jsKey = toJS(key, "", ctx);
    if (map2 instanceof Map) {
      map2.set(jsKey, toJS(value, jsKey, ctx));
    } else if (map2 instanceof Set) {
      map2.add(jsKey);
    } else {
      const stringKey = stringifyKey(key, jsKey, ctx);
      const jsValue = toJS(value, stringKey, ctx);
      if (stringKey in map2)
        Object.defineProperty(map2, stringKey, {
          value: jsValue,
          writable: true,
          enumerable: true,
          configurable: true
        });
      else
        map2[stringKey] = jsValue;
    }
  }
  return map2;
}
function stringifyKey(key, jsKey, ctx) {
  if (jsKey === null)
    return "";
  if (typeof jsKey !== "object")
    return String(jsKey);
  if (isNode(key) && ctx?.doc) {
    const strCtx = createStringifyContext(ctx.doc, {});
    strCtx.anchors = /* @__PURE__ */ new Set();
    for (const node of ctx.anchors.keys())
      strCtx.anchors.add(node.anchor);
    strCtx.inFlow = true;
    strCtx.inStringifyKey = true;
    const strKey = key.toString(strCtx);
    if (!ctx.mapKeyWarned) {
      let jsonStr = JSON.stringify(strKey);
      if (jsonStr.length > 40)
        jsonStr = jsonStr.substring(0, 36) + '..."';
      warn(ctx.doc.options.logLevel, `Keys with collection values will be stringified due to JS Object restrictions: ${jsonStr}. Set mapAsMap: true to use object keys.`);
      ctx.mapKeyWarned = true;
    }
    return strKey;
  }
  return JSON.stringify(jsKey);
}

// node_modules/yaml/browser/dist/nodes/Pair.js
function createPair(key, value, ctx) {
  const k = createNode(key, void 0, ctx);
  const v = createNode(value, void 0, ctx);
  return new Pair(k, v);
}
var Pair = class _Pair {
  constructor(key, value = null) {
    Object.defineProperty(this, NODE_TYPE, { value: PAIR });
    this.key = key;
    this.value = value;
  }
  clone(schema4) {
    let { key, value } = this;
    if (isNode(key))
      key = key.clone(schema4);
    if (isNode(value))
      value = value.clone(schema4);
    return new _Pair(key, value);
  }
  toJSON(_, ctx) {
    const pair = ctx?.mapAsMap ? /* @__PURE__ */ new Map() : {};
    return addPairToJSMap(ctx, pair, this);
  }
  toString(ctx, onComment, onChompKeep) {
    return ctx?.doc ? stringifyPair(this, ctx, onComment, onChompKeep) : JSON.stringify(this);
  }
};

// node_modules/yaml/browser/dist/stringify/stringifyCollection.js
function stringifyCollection(collection, ctx, options) {
  const flow = ctx.inFlow ?? collection.flow;
  const stringify5 = flow ? stringifyFlowCollection : stringifyBlockCollection;
  return stringify5(collection, ctx, options);
}
function stringifyBlockCollection({ comment, items }, ctx, { blockItemPrefix, flowChars, itemIndent, onChompKeep, onComment }) {
  const { indent, options: { commentString } } = ctx;
  const itemCtx = Object.assign({}, ctx, { indent: itemIndent, type: null });
  let chompKeep = false;
  const lines = [];
  for (let i = 0; i < items.length; ++i) {
    const item = items[i];
    let comment2 = null;
    if (isNode(item)) {
      if (!chompKeep && item.spaceBefore)
        lines.push("");
      addCommentBefore(ctx, lines, item.commentBefore, chompKeep);
      if (item.comment)
        comment2 = item.comment;
    } else if (isPair(item)) {
      const ik = isNode(item.key) ? item.key : null;
      if (ik) {
        if (!chompKeep && ik.spaceBefore)
          lines.push("");
        addCommentBefore(ctx, lines, ik.commentBefore, chompKeep);
      }
    }
    chompKeep = false;
    let str2 = stringify(item, itemCtx, () => comment2 = null, () => chompKeep = true);
    if (comment2)
      str2 += lineComment(str2, itemIndent, commentString(comment2));
    if (chompKeep && comment2)
      chompKeep = false;
    lines.push(blockItemPrefix + str2);
  }
  let str;
  if (lines.length === 0) {
    str = flowChars.start + flowChars.end;
  } else {
    str = lines[0];
    for (let i = 1; i < lines.length; ++i) {
      const line = lines[i];
      str += line ? `
${indent}${line}` : "\n";
    }
  }
  if (comment) {
    str += "\n" + indentComment(commentString(comment), indent);
    if (onComment)
      onComment();
  } else if (chompKeep && onChompKeep)
    onChompKeep();
  return str;
}
function stringifyFlowCollection({ items }, ctx, { flowChars, itemIndent }) {
  const { indent, indentStep, flowCollectionPadding: fcPadding, options: { commentString } } = ctx;
  itemIndent += indentStep;
  const itemCtx = Object.assign({}, ctx, {
    indent: itemIndent,
    inFlow: true,
    type: null
  });
  let reqNewline = false;
  let linesAtValue = 0;
  const lines = [];
  for (let i = 0; i < items.length; ++i) {
    const item = items[i];
    let comment = null;
    if (isNode(item)) {
      if (item.spaceBefore)
        lines.push("");
      addCommentBefore(ctx, lines, item.commentBefore, false);
      if (item.comment)
        comment = item.comment;
    } else if (isPair(item)) {
      const ik = isNode(item.key) ? item.key : null;
      if (ik) {
        if (ik.spaceBefore)
          lines.push("");
        addCommentBefore(ctx, lines, ik.commentBefore, false);
        if (ik.comment)
          reqNewline = true;
      }
      const iv = isNode(item.value) ? item.value : null;
      if (iv) {
        if (iv.comment)
          comment = iv.comment;
        if (iv.commentBefore)
          reqNewline = true;
      } else if (item.value == null && ik?.comment) {
        comment = ik.comment;
      }
    }
    if (comment)
      reqNewline = true;
    let str = stringify(item, itemCtx, () => comment = null);
    reqNewline || (reqNewline = lines.length > linesAtValue || str.includes("\n"));
    if (i < items.length - 1) {
      str += ",";
    } else if (ctx.options.trailingComma) {
      if (ctx.options.lineWidth > 0) {
        reqNewline || (reqNewline = lines.reduce((sum, line) => sum + line.length + 2, 2) + (str.length + 2) > ctx.options.lineWidth);
      }
      if (reqNewline) {
        str += ",";
      }
    }
    if (comment)
      str += lineComment(str, itemIndent, commentString(comment));
    lines.push(str);
    linesAtValue = lines.length;
  }
  const { start, end } = flowChars;
  if (lines.length === 0) {
    return start + end;
  } else {
    if (!reqNewline) {
      const len = lines.reduce((sum, line) => sum + line.length + 2, 2);
      reqNewline = ctx.options.lineWidth > 0 && len > ctx.options.lineWidth;
    }
    if (reqNewline) {
      let str = start;
      for (const line of lines)
        str += line ? `
${indentStep}${indent}${line}` : "\n";
      return `${str}
${indent}${end}`;
    } else {
      return `${start}${fcPadding}${lines.join(" ")}${fcPadding}${end}`;
    }
  }
}
function addCommentBefore({ indent, options: { commentString } }, lines, comment, chompKeep) {
  if (comment && chompKeep)
    comment = comment.replace(/^\n+/, "");
  if (comment) {
    const ic = indentComment(commentString(comment), indent);
    lines.push(ic.trimStart());
  }
}

// node_modules/yaml/browser/dist/nodes/YAMLMap.js
function findPair(items, key) {
  const k = isScalar(key) ? key.value : key;
  for (const it of items) {
    if (isPair(it)) {
      if (it.key === key || it.key === k)
        return it;
      if (isScalar(it.key) && it.key.value === k)
        return it;
    }
  }
  return void 0;
}
var YAMLMap = class extends Collection {
  static get tagName() {
    return "tag:yaml.org,2002:map";
  }
  constructor(schema4) {
    super(MAP, schema4);
    this.items = [];
  }
  /**
   * A generic collection parsing method that can be extended
   * to other node classes that inherit from YAMLMap
   */
  static from(schema4, obj, ctx) {
    const { keepUndefined, replacer } = ctx;
    const map2 = new this(schema4);
    const add = (key, value) => {
      if (typeof replacer === "function")
        value = replacer.call(obj, key, value);
      else if (Array.isArray(replacer) && !replacer.includes(key))
        return;
      if (value !== void 0 || keepUndefined)
        map2.items.push(createPair(key, value, ctx));
    };
    if (obj instanceof Map) {
      for (const [key, value] of obj)
        add(key, value);
    } else if (obj && typeof obj === "object") {
      for (const key of Object.keys(obj))
        add(key, obj[key]);
    }
    if (typeof schema4.sortMapEntries === "function") {
      map2.items.sort(schema4.sortMapEntries);
    }
    return map2;
  }
  /**
   * Adds a value to the collection.
   *
   * @param overwrite - If not set `true`, using a key that is already in the
   *   collection will throw. Otherwise, overwrites the previous value.
   */
  add(pair, overwrite) {
    let _pair;
    if (isPair(pair))
      _pair = pair;
    else if (!pair || typeof pair !== "object" || !("key" in pair)) {
      _pair = new Pair(pair, pair?.value);
    } else
      _pair = new Pair(pair.key, pair.value);
    const prev = findPair(this.items, _pair.key);
    const sortEntries = this.schema?.sortMapEntries;
    if (prev) {
      if (!overwrite)
        throw new Error(`Key ${_pair.key} already set`);
      if (isScalar(prev.value) && isScalarValue(_pair.value))
        prev.value.value = _pair.value;
      else
        prev.value = _pair.value;
    } else if (sortEntries) {
      const i = this.items.findIndex((item) => sortEntries(_pair, item) < 0);
      if (i === -1)
        this.items.push(_pair);
      else
        this.items.splice(i, 0, _pair);
    } else {
      this.items.push(_pair);
    }
  }
  delete(key) {
    const it = findPair(this.items, key);
    if (!it)
      return false;
    const del = this.items.splice(this.items.indexOf(it), 1);
    return del.length > 0;
  }
  get(key, keepScalar) {
    const it = findPair(this.items, key);
    const node = it?.value;
    return (!keepScalar && isScalar(node) ? node.value : node) ?? void 0;
  }
  has(key) {
    return !!findPair(this.items, key);
  }
  set(key, value) {
    this.add(new Pair(key, value), true);
  }
  /**
   * @param ctx - Conversion context, originally set in Document#toJS()
   * @param {Class} Type - If set, forces the returned collection type
   * @returns Instance of Type, Map, or Object
   */
  toJSON(_, ctx, Type) {
    const map2 = Type ? new Type() : ctx?.mapAsMap ? /* @__PURE__ */ new Map() : {};
    if (ctx?.onCreate)
      ctx.onCreate(map2);
    for (const item of this.items)
      addPairToJSMap(ctx, map2, item);
    return map2;
  }
  toString(ctx, onComment, onChompKeep) {
    if (!ctx)
      return JSON.stringify(this);
    for (const item of this.items) {
      if (!isPair(item))
        throw new Error(`Map items must all be pairs; found ${JSON.stringify(item)} instead`);
    }
    if (!ctx.allNullValues && this.hasAllNullValues(false))
      ctx = Object.assign({}, ctx, { allNullValues: true });
    return stringifyCollection(this, ctx, {
      blockItemPrefix: "",
      flowChars: { start: "{", end: "}" },
      itemIndent: ctx.indent || "",
      onChompKeep,
      onComment
    });
  }
};

// node_modules/yaml/browser/dist/schema/common/map.js
var map = {
  collection: "map",
  default: true,
  nodeClass: YAMLMap,
  tag: "tag:yaml.org,2002:map",
  resolve(map2, onError) {
    if (!isMap(map2))
      onError("Expected a mapping for this tag");
    return map2;
  },
  createNode: (schema4, obj, ctx) => YAMLMap.from(schema4, obj, ctx)
};

// node_modules/yaml/browser/dist/nodes/YAMLSeq.js
var YAMLSeq = class extends Collection {
  static get tagName() {
    return "tag:yaml.org,2002:seq";
  }
  constructor(schema4) {
    super(SEQ, schema4);
    this.items = [];
  }
  add(value) {
    this.items.push(value);
  }
  /**
   * Removes a value from the collection.
   *
   * `key` must contain a representation of an integer for this to succeed.
   * It may be wrapped in a `Scalar`.
   *
   * @returns `true` if the item was found and removed.
   */
  delete(key) {
    const idx = asItemIndex(key);
    if (typeof idx !== "number")
      return false;
    const del = this.items.splice(idx, 1);
    return del.length > 0;
  }
  get(key, keepScalar) {
    const idx = asItemIndex(key);
    if (typeof idx !== "number")
      return void 0;
    const it = this.items[idx];
    return !keepScalar && isScalar(it) ? it.value : it;
  }
  /**
   * Checks if the collection includes a value with the key `key`.
   *
   * `key` must contain a representation of an integer for this to succeed.
   * It may be wrapped in a `Scalar`.
   */
  has(key) {
    const idx = asItemIndex(key);
    return typeof idx === "number" && idx < this.items.length;
  }
  /**
   * Sets a value in this collection. For `!!set`, `value` needs to be a
   * boolean to add/remove the item from the set.
   *
   * If `key` does not contain a representation of an integer, this will throw.
   * It may be wrapped in a `Scalar`.
   */
  set(key, value) {
    const idx = asItemIndex(key);
    if (typeof idx !== "number")
      throw new Error(`Expected a valid index, not ${key}.`);
    const prev = this.items[idx];
    if (isScalar(prev) && isScalarValue(value))
      prev.value = value;
    else
      this.items[idx] = value;
  }
  toJSON(_, ctx) {
    const seq2 = [];
    if (ctx?.onCreate)
      ctx.onCreate(seq2);
    let i = 0;
    for (const item of this.items)
      seq2.push(toJS(item, String(i++), ctx));
    return seq2;
  }
  toString(ctx, onComment, onChompKeep) {
    if (!ctx)
      return JSON.stringify(this);
    return stringifyCollection(this, ctx, {
      blockItemPrefix: "- ",
      flowChars: { start: "[", end: "]" },
      itemIndent: (ctx.indent || "") + "  ",
      onChompKeep,
      onComment
    });
  }
  static from(schema4, obj, ctx) {
    const { replacer } = ctx;
    const seq2 = new this(schema4);
    if (obj && Symbol.iterator in Object(obj)) {
      let i = 0;
      for (let it of obj) {
        if (typeof replacer === "function") {
          const key = obj instanceof Set ? it : String(i++);
          it = replacer.call(obj, key, it);
        }
        seq2.items.push(createNode(it, void 0, ctx));
      }
    }
    return seq2;
  }
};
function asItemIndex(key) {
  let idx = isScalar(key) ? key.value : key;
  if (idx && typeof idx === "string")
    idx = Number(idx);
  return typeof idx === "number" && Number.isInteger(idx) && idx >= 0 ? idx : null;
}

// node_modules/yaml/browser/dist/schema/common/seq.js
var seq = {
  collection: "seq",
  default: true,
  nodeClass: YAMLSeq,
  tag: "tag:yaml.org,2002:seq",
  resolve(seq2, onError) {
    if (!isSeq(seq2))
      onError("Expected a sequence for this tag");
    return seq2;
  },
  createNode: (schema4, obj, ctx) => YAMLSeq.from(schema4, obj, ctx)
};

// node_modules/yaml/browser/dist/schema/common/string.js
var string = {
  identify: (value) => typeof value === "string",
  default: true,
  tag: "tag:yaml.org,2002:str",
  resolve: (str) => str,
  stringify(item, ctx, onComment, onChompKeep) {
    ctx = Object.assign({ actualString: true }, ctx);
    return stringifyString(item, ctx, onComment, onChompKeep);
  }
};

// node_modules/yaml/browser/dist/schema/common/null.js
var nullTag = {
  identify: (value) => value == null,
  createNode: () => new Scalar(null),
  default: true,
  tag: "tag:yaml.org,2002:null",
  test: /^(?:~|[Nn]ull|NULL)?$/,
  resolve: () => new Scalar(null),
  stringify: ({ source }, ctx) => typeof source === "string" && nullTag.test.test(source) ? source : ctx.options.nullStr
};

// node_modules/yaml/browser/dist/schema/core/bool.js
var boolTag = {
  identify: (value) => typeof value === "boolean",
  default: true,
  tag: "tag:yaml.org,2002:bool",
  test: /^(?:[Tt]rue|TRUE|[Ff]alse|FALSE)$/,
  resolve: (str) => new Scalar(str[0] === "t" || str[0] === "T"),
  stringify({ source, value }, ctx) {
    if (source && boolTag.test.test(source)) {
      const sv = source[0] === "t" || source[0] === "T";
      if (value === sv)
        return source;
    }
    return value ? ctx.options.trueStr : ctx.options.falseStr;
  }
};

// node_modules/yaml/browser/dist/stringify/stringifyNumber.js
function stringifyNumber({ format, minFractionDigits, tag, value }) {
  if (typeof value === "bigint")
    return String(value);
  const num = typeof value === "number" ? value : Number(value);
  if (!isFinite(num))
    return isNaN(num) ? ".nan" : num < 0 ? "-.inf" : ".inf";
  let n = Object.is(value, -0) ? "-0" : JSON.stringify(value);
  if (!format && minFractionDigits && (!tag || tag === "tag:yaml.org,2002:float") && /^-?\d/.test(n) && !n.includes("e")) {
    let i = n.indexOf(".");
    if (i < 0) {
      i = n.length;
      n += ".";
    }
    let d = minFractionDigits - (n.length - i - 1);
    while (d-- > 0)
      n += "0";
  }
  return n;
}

// node_modules/yaml/browser/dist/schema/core/float.js
var floatNaN = {
  identify: (value) => typeof value === "number",
  default: true,
  tag: "tag:yaml.org,2002:float",
  test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
  resolve: (str) => str.slice(-3).toLowerCase() === "nan" ? NaN : str[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
  stringify: stringifyNumber
};
var floatExp = {
  identify: (value) => typeof value === "number",
  default: true,
  tag: "tag:yaml.org,2002:float",
  format: "EXP",
  test: /^[-+]?(?:\.[0-9]+|[0-9]+(?:\.[0-9]*)?)[eE][-+]?[0-9]+$/,
  resolve: (str) => parseFloat(str),
  stringify(node) {
    const num = Number(node.value);
    return isFinite(num) ? num.toExponential() : stringifyNumber(node);
  }
};
var float = {
  identify: (value) => typeof value === "number",
  default: true,
  tag: "tag:yaml.org,2002:float",
  test: /^[-+]?(?:\.[0-9]+|[0-9]+\.[0-9]*)$/,
  resolve(str) {
    const node = new Scalar(parseFloat(str));
    const dot = str.indexOf(".");
    if (dot !== -1 && str[str.length - 1] === "0")
      node.minFractionDigits = str.length - dot - 1;
    return node;
  },
  stringify: stringifyNumber
};

// node_modules/yaml/browser/dist/schema/core/int.js
var intIdentify = (value) => typeof value === "bigint" || Number.isInteger(value);
var intResolve = (str, offset, radix, { intAsBigInt }) => intAsBigInt ? BigInt(str) : parseInt(str.substring(offset), radix);
function intStringify(node, radix, prefix) {
  const { value } = node;
  if (intIdentify(value) && value >= 0)
    return prefix + value.toString(radix);
  return stringifyNumber(node);
}
var intOct = {
  identify: (value) => intIdentify(value) && value >= 0,
  default: true,
  tag: "tag:yaml.org,2002:int",
  format: "OCT",
  test: /^0o[0-7]+$/,
  resolve: (str, _onError, opt) => intResolve(str, 2, 8, opt),
  stringify: (node) => intStringify(node, 8, "0o")
};
var int = {
  identify: intIdentify,
  default: true,
  tag: "tag:yaml.org,2002:int",
  test: /^[-+]?[0-9]+$/,
  resolve: (str, _onError, opt) => intResolve(str, 0, 10, opt),
  stringify: stringifyNumber
};
var intHex = {
  identify: (value) => intIdentify(value) && value >= 0,
  default: true,
  tag: "tag:yaml.org,2002:int",
  format: "HEX",
  test: /^0x[0-9a-fA-F]+$/,
  resolve: (str, _onError, opt) => intResolve(str, 2, 16, opt),
  stringify: (node) => intStringify(node, 16, "0x")
};

// node_modules/yaml/browser/dist/schema/core/schema.js
var schema = [
  map,
  seq,
  string,
  nullTag,
  boolTag,
  intOct,
  int,
  intHex,
  floatNaN,
  floatExp,
  float
];

// node_modules/yaml/browser/dist/schema/json/schema.js
function intIdentify2(value) {
  return typeof value === "bigint" || Number.isInteger(value);
}
var stringifyJSON = ({ value }) => JSON.stringify(value);
var jsonScalars = [
  {
    identify: (value) => typeof value === "string",
    default: true,
    tag: "tag:yaml.org,2002:str",
    resolve: (str) => str,
    stringify: stringifyJSON
  },
  {
    identify: (value) => value == null,
    createNode: () => new Scalar(null),
    default: true,
    tag: "tag:yaml.org,2002:null",
    test: /^null$/,
    resolve: () => null,
    stringify: stringifyJSON
  },
  {
    identify: (value) => typeof value === "boolean",
    default: true,
    tag: "tag:yaml.org,2002:bool",
    test: /^true$|^false$/,
    resolve: (str) => str === "true",
    stringify: stringifyJSON
  },
  {
    identify: intIdentify2,
    default: true,
    tag: "tag:yaml.org,2002:int",
    test: /^-?(?:0|[1-9][0-9]*)$/,
    resolve: (str, _onError, { intAsBigInt }) => intAsBigInt ? BigInt(str) : parseInt(str, 10),
    stringify: ({ value }) => intIdentify2(value) ? value.toString() : JSON.stringify(value)
  },
  {
    identify: (value) => typeof value === "number",
    default: true,
    tag: "tag:yaml.org,2002:float",
    test: /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]*)?(?:[eE][-+]?[0-9]+)?$/,
    resolve: (str) => parseFloat(str),
    stringify: stringifyJSON
  }
];
var jsonError = {
  default: true,
  tag: "",
  test: /^/,
  resolve(str, onError) {
    onError(`Unresolved plain scalar ${JSON.stringify(str)}`);
    return str;
  }
};
var schema2 = [map, seq].concat(jsonScalars, jsonError);

// node_modules/yaml/browser/dist/schema/yaml-1.1/binary.js
var binary = {
  identify: (value) => value instanceof Uint8Array,
  // Buffer inherits from Uint8Array
  default: false,
  tag: "tag:yaml.org,2002:binary",
  /**
   * Returns a Buffer in node and an Uint8Array in browsers
   *
   * To use the resulting buffer as an image, you'll want to do something like:
   *
   *   const blob = new Blob([buffer], { type: 'image/jpeg' })
   *   document.querySelector('#photo').src = URL.createObjectURL(blob)
   */
  resolve(src, onError) {
    if (typeof atob === "function") {
      const str = atob(src.replace(/[\n\r]/g, ""));
      const buffer = new Uint8Array(str.length);
      for (let i = 0; i < str.length; ++i)
        buffer[i] = str.charCodeAt(i);
      return buffer;
    } else {
      onError("This environment does not support reading binary tags; either Buffer or atob is required");
      return src;
    }
  },
  stringify({ comment, type, value }, ctx, onComment, onChompKeep) {
    if (!value)
      return "";
    const buf = value;
    let str;
    if (typeof btoa === "function") {
      let s = "";
      for (let i = 0; i < buf.length; ++i)
        s += String.fromCharCode(buf[i]);
      str = btoa(s);
    } else {
      throw new Error("This environment does not support writing binary tags; either Buffer or btoa is required");
    }
    type ?? (type = Scalar.BLOCK_LITERAL);
    if (type !== Scalar.QUOTE_DOUBLE) {
      const lineWidth = Math.max(ctx.options.lineWidth - ctx.indent.length, ctx.options.minContentWidth);
      const n = Math.ceil(str.length / lineWidth);
      const lines = new Array(n);
      for (let i = 0, o = 0; i < n; ++i, o += lineWidth) {
        lines[i] = str.substr(o, lineWidth);
      }
      str = lines.join(type === Scalar.BLOCK_LITERAL ? "\n" : " ");
    }
    return stringifyString({ comment, type, value: str }, ctx, onComment, onChompKeep);
  }
};

// node_modules/yaml/browser/dist/schema/yaml-1.1/pairs.js
function resolvePairs(seq2, onError) {
  if (isSeq(seq2)) {
    for (let i = 0; i < seq2.items.length; ++i) {
      let item = seq2.items[i];
      if (isPair(item))
        continue;
      else if (isMap(item)) {
        if (item.items.length > 1)
          onError("Each pair must have its own sequence indicator");
        const pair = item.items[0] || new Pair(new Scalar(null));
        if (item.commentBefore)
          pair.key.commentBefore = pair.key.commentBefore ? `${item.commentBefore}
${pair.key.commentBefore}` : item.commentBefore;
        if (item.comment) {
          const cn = pair.value ?? pair.key;
          cn.comment = cn.comment ? `${item.comment}
${cn.comment}` : item.comment;
        }
        item = pair;
      }
      seq2.items[i] = isPair(item) ? item : new Pair(item);
    }
  } else
    onError("Expected a sequence for this tag");
  return seq2;
}
function createPairs(schema4, iterable, ctx) {
  const { replacer } = ctx;
  const pairs2 = new YAMLSeq(schema4);
  pairs2.tag = "tag:yaml.org,2002:pairs";
  let i = 0;
  if (iterable && Symbol.iterator in Object(iterable))
    for (let it of iterable) {
      if (typeof replacer === "function")
        it = replacer.call(iterable, String(i++), it);
      let key, value;
      if (Array.isArray(it)) {
        if (it.length === 2) {
          key = it[0];
          value = it[1];
        } else
          throw new TypeError(`Expected [key, value] tuple: ${it}`);
      } else if (it && it instanceof Object) {
        const keys = Object.keys(it);
        if (keys.length === 1) {
          key = keys[0];
          value = it[key];
        } else {
          throw new TypeError(`Expected tuple with one key, not ${keys.length} keys`);
        }
      } else {
        key = it;
      }
      pairs2.items.push(createPair(key, value, ctx));
    }
  return pairs2;
}
var pairs = {
  collection: "seq",
  default: false,
  tag: "tag:yaml.org,2002:pairs",
  resolve: resolvePairs,
  createNode: createPairs
};

// node_modules/yaml/browser/dist/schema/yaml-1.1/omap.js
var YAMLOMap = class _YAMLOMap extends YAMLSeq {
  constructor() {
    super();
    this.add = YAMLMap.prototype.add.bind(this);
    this.delete = YAMLMap.prototype.delete.bind(this);
    this.get = YAMLMap.prototype.get.bind(this);
    this.has = YAMLMap.prototype.has.bind(this);
    this.set = YAMLMap.prototype.set.bind(this);
    this.tag = _YAMLOMap.tag;
  }
  /**
   * If `ctx` is given, the return type is actually `Map<unknown, unknown>`,
   * but TypeScript won't allow widening the signature of a child method.
   */
  toJSON(_, ctx) {
    if (!ctx)
      return super.toJSON(_);
    const map2 = /* @__PURE__ */ new Map();
    if (ctx?.onCreate)
      ctx.onCreate(map2);
    for (const pair of this.items) {
      let key, value;
      if (isPair(pair)) {
        key = toJS(pair.key, "", ctx);
        value = toJS(pair.value, key, ctx);
      } else {
        key = toJS(pair, "", ctx);
      }
      if (map2.has(key))
        throw new Error("Ordered maps must not include duplicate keys");
      map2.set(key, value);
    }
    return map2;
  }
  static from(schema4, iterable, ctx) {
    const pairs2 = createPairs(schema4, iterable, ctx);
    const omap2 = new this();
    omap2.items = pairs2.items;
    return omap2;
  }
};
YAMLOMap.tag = "tag:yaml.org,2002:omap";
var omap = {
  collection: "seq",
  identify: (value) => value instanceof Map,
  nodeClass: YAMLOMap,
  default: false,
  tag: "tag:yaml.org,2002:omap",
  resolve(seq2, onError) {
    const pairs2 = resolvePairs(seq2, onError);
    const seenKeys = [];
    for (const { key } of pairs2.items) {
      if (isScalar(key)) {
        if (seenKeys.includes(key.value)) {
          onError(`Ordered maps must not include duplicate keys: ${key.value}`);
        } else {
          seenKeys.push(key.value);
        }
      }
    }
    return Object.assign(new YAMLOMap(), pairs2);
  },
  createNode: (schema4, iterable, ctx) => YAMLOMap.from(schema4, iterable, ctx)
};

// node_modules/yaml/browser/dist/schema/yaml-1.1/bool.js
function boolStringify({ value, source }, ctx) {
  const boolObj = value ? trueTag : falseTag;
  if (source && boolObj.test.test(source))
    return source;
  return value ? ctx.options.trueStr : ctx.options.falseStr;
}
var trueTag = {
  identify: (value) => value === true,
  default: true,
  tag: "tag:yaml.org,2002:bool",
  test: /^(?:Y|y|[Yy]es|YES|[Tt]rue|TRUE|[Oo]n|ON)$/,
  resolve: () => new Scalar(true),
  stringify: boolStringify
};
var falseTag = {
  identify: (value) => value === false,
  default: true,
  tag: "tag:yaml.org,2002:bool",
  test: /^(?:N|n|[Nn]o|NO|[Ff]alse|FALSE|[Oo]ff|OFF)$/,
  resolve: () => new Scalar(false),
  stringify: boolStringify
};

// node_modules/yaml/browser/dist/schema/yaml-1.1/float.js
var floatNaN2 = {
  identify: (value) => typeof value === "number",
  default: true,
  tag: "tag:yaml.org,2002:float",
  test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
  resolve: (str) => str.slice(-3).toLowerCase() === "nan" ? NaN : str[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
  stringify: stringifyNumber
};
var floatExp2 = {
  identify: (value) => typeof value === "number",
  default: true,
  tag: "tag:yaml.org,2002:float",
  format: "EXP",
  test: /^[-+]?(?:[0-9][0-9_]*)?(?:\.[0-9_]*)?[eE][-+]?[0-9]+$/,
  resolve: (str) => parseFloat(str.replace(/_/g, "")),
  stringify(node) {
    const num = Number(node.value);
    return isFinite(num) ? num.toExponential() : stringifyNumber(node);
  }
};
var float2 = {
  identify: (value) => typeof value === "number",
  default: true,
  tag: "tag:yaml.org,2002:float",
  test: /^[-+]?(?:[0-9][0-9_]*)?\.[0-9_]*$/,
  resolve(str) {
    const node = new Scalar(parseFloat(str.replace(/_/g, "")));
    const dot = str.indexOf(".");
    if (dot !== -1) {
      const f = str.substring(dot + 1).replace(/_/g, "");
      if (f[f.length - 1] === "0")
        node.minFractionDigits = f.length;
    }
    return node;
  },
  stringify: stringifyNumber
};

// node_modules/yaml/browser/dist/schema/yaml-1.1/int.js
var intIdentify3 = (value) => typeof value === "bigint" || Number.isInteger(value);
function intResolve2(str, offset, radix, { intAsBigInt }) {
  const sign = str[0];
  if (sign === "-" || sign === "+")
    offset += 1;
  str = str.substring(offset).replace(/_/g, "");
  if (intAsBigInt) {
    switch (radix) {
      case 2:
        str = `0b${str}`;
        break;
      case 8:
        str = `0o${str}`;
        break;
      case 16:
        str = `0x${str}`;
        break;
    }
    const n2 = BigInt(str);
    return sign === "-" ? BigInt(-1) * n2 : n2;
  }
  const n = parseInt(str, radix);
  return sign === "-" ? -1 * n : n;
}
function intStringify2(node, radix, prefix) {
  const { value } = node;
  if (intIdentify3(value)) {
    const str = value.toString(radix);
    return value < 0 ? "-" + prefix + str.substr(1) : prefix + str;
  }
  return stringifyNumber(node);
}
var intBin = {
  identify: intIdentify3,
  default: true,
  tag: "tag:yaml.org,2002:int",
  format: "BIN",
  test: /^[-+]?0b[0-1_]+$/,
  resolve: (str, _onError, opt) => intResolve2(str, 2, 2, opt),
  stringify: (node) => intStringify2(node, 2, "0b")
};
var intOct2 = {
  identify: intIdentify3,
  default: true,
  tag: "tag:yaml.org,2002:int",
  format: "OCT",
  test: /^[-+]?0[0-7_]+$/,
  resolve: (str, _onError, opt) => intResolve2(str, 1, 8, opt),
  stringify: (node) => intStringify2(node, 8, "0")
};
var int2 = {
  identify: intIdentify3,
  default: true,
  tag: "tag:yaml.org,2002:int",
  test: /^[-+]?[0-9][0-9_]*$/,
  resolve: (str, _onError, opt) => intResolve2(str, 0, 10, opt),
  stringify: stringifyNumber
};
var intHex2 = {
  identify: intIdentify3,
  default: true,
  tag: "tag:yaml.org,2002:int",
  format: "HEX",
  test: /^[-+]?0x[0-9a-fA-F_]+$/,
  resolve: (str, _onError, opt) => intResolve2(str, 2, 16, opt),
  stringify: (node) => intStringify2(node, 16, "0x")
};

// node_modules/yaml/browser/dist/schema/yaml-1.1/set.js
var YAMLSet = class _YAMLSet extends YAMLMap {
  constructor(schema4) {
    super(schema4);
    this.tag = _YAMLSet.tag;
  }
  add(key) {
    let pair;
    if (isPair(key))
      pair = key;
    else if (key && typeof key === "object" && "key" in key && "value" in key && key.value === null)
      pair = new Pair(key.key, null);
    else
      pair = new Pair(key, null);
    const prev = findPair(this.items, pair.key);
    if (!prev)
      this.items.push(pair);
  }
  /**
   * If `keepPair` is `true`, returns the Pair matching `key`.
   * Otherwise, returns the value of that Pair's key.
   */
  get(key, keepPair) {
    const pair = findPair(this.items, key);
    return !keepPair && isPair(pair) ? isScalar(pair.key) ? pair.key.value : pair.key : pair;
  }
  set(key, value) {
    if (typeof value !== "boolean")
      throw new Error(`Expected boolean value for set(key, value) in a YAML set, not ${typeof value}`);
    const prev = findPair(this.items, key);
    if (prev && !value) {
      this.items.splice(this.items.indexOf(prev), 1);
    } else if (!prev && value) {
      this.items.push(new Pair(key));
    }
  }
  toJSON(_, ctx) {
    return super.toJSON(_, ctx, Set);
  }
  toString(ctx, onComment, onChompKeep) {
    if (!ctx)
      return JSON.stringify(this);
    if (this.hasAllNullValues(true))
      return super.toString(Object.assign({}, ctx, { allNullValues: true }), onComment, onChompKeep);
    else
      throw new Error("Set items must all have null values");
  }
  static from(schema4, iterable, ctx) {
    const { replacer } = ctx;
    const set2 = new this(schema4);
    if (iterable && Symbol.iterator in Object(iterable))
      for (let value of iterable) {
        if (typeof replacer === "function")
          value = replacer.call(iterable, value, value);
        set2.items.push(createPair(value, null, ctx));
      }
    return set2;
  }
};
YAMLSet.tag = "tag:yaml.org,2002:set";
var set = {
  collection: "map",
  identify: (value) => value instanceof Set,
  nodeClass: YAMLSet,
  default: false,
  tag: "tag:yaml.org,2002:set",
  createNode: (schema4, iterable, ctx) => YAMLSet.from(schema4, iterable, ctx),
  resolve(map2, onError) {
    if (isMap(map2)) {
      if (map2.hasAllNullValues(true))
        return Object.assign(new YAMLSet(), map2);
      else
        onError("Set items must all have null values");
    } else
      onError("Expected a mapping for this tag");
    return map2;
  }
};

// node_modules/yaml/browser/dist/schema/yaml-1.1/timestamp.js
function parseSexagesimal(str, asBigInt) {
  const sign = str[0];
  const parts = sign === "-" || sign === "+" ? str.substring(1) : str;
  const num = (n) => asBigInt ? BigInt(n) : Number(n);
  const res = parts.replace(/_/g, "").split(":").reduce((res2, p) => res2 * num(60) + num(p), num(0));
  return sign === "-" ? num(-1) * res : res;
}
function stringifySexagesimal(node) {
  let { value } = node;
  let num = (n) => n;
  if (typeof value === "bigint")
    num = (n) => BigInt(n);
  else if (isNaN(value) || !isFinite(value))
    return stringifyNumber(node);
  let sign = "";
  if (value < 0) {
    sign = "-";
    value *= num(-1);
  }
  const _60 = num(60);
  const parts = [value % _60];
  if (value < 60) {
    parts.unshift(0);
  } else {
    value = (value - parts[0]) / _60;
    parts.unshift(value % _60);
    if (value >= 60) {
      value = (value - parts[0]) / _60;
      parts.unshift(value);
    }
  }
  return sign + parts.map((n) => String(n).padStart(2, "0")).join(":").replace(/000000\d*$/, "");
}
var intTime = {
  identify: (value) => typeof value === "bigint" || Number.isInteger(value),
  default: true,
  tag: "tag:yaml.org,2002:int",
  format: "TIME",
  test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+$/,
  resolve: (str, _onError, { intAsBigInt }) => parseSexagesimal(str, intAsBigInt),
  stringify: stringifySexagesimal
};
var floatTime = {
  identify: (value) => typeof value === "number",
  default: true,
  tag: "tag:yaml.org,2002:float",
  format: "TIME",
  test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+\.[0-9_]*$/,
  resolve: (str) => parseSexagesimal(str, false),
  stringify: stringifySexagesimal
};
var timestamp = {
  identify: (value) => value instanceof Date,
  default: true,
  tag: "tag:yaml.org,2002:timestamp",
  // If the time zone is omitted, the timestamp is assumed to be specified in UTC. The time part
  // may be omitted altogether, resulting in a date format. In such a case, the time part is
  // assumed to be 00:00:00Z (start of day, UTC).
  test: RegExp("^([0-9]{4})-([0-9]{1,2})-([0-9]{1,2})(?:(?:t|T|[ \\t]+)([0-9]{1,2}):([0-9]{1,2}):([0-9]{1,2}(\\.[0-9]+)?)(?:[ \\t]*(Z|[-+][012]?[0-9](?::[0-9]{2})?))?)?$"),
  resolve(str) {
    const match = str.match(timestamp.test);
    if (!match)
      throw new Error("!!timestamp expects a date, starting with yyyy-mm-dd");
    const [, year, month, day, hour, minute, second] = match.map(Number);
    const millisec = match[7] ? Number((match[7] + "00").substr(1, 3)) : 0;
    let date = Date.UTC(year, month - 1, day, hour || 0, minute || 0, second || 0, millisec);
    const tz = match[8];
    if (tz && tz !== "Z") {
      let d = parseSexagesimal(tz, false);
      if (Math.abs(d) < 30)
        d *= 60;
      date -= 6e4 * d;
    }
    return new Date(date);
  },
  stringify: ({ value }) => value?.toISOString().replace(/(T00:00:00)?\.000Z$/, "") ?? ""
};

// node_modules/yaml/browser/dist/schema/yaml-1.1/schema.js
var schema3 = [
  map,
  seq,
  string,
  nullTag,
  trueTag,
  falseTag,
  intBin,
  intOct2,
  int2,
  intHex2,
  floatNaN2,
  floatExp2,
  float2,
  binary,
  merge,
  omap,
  pairs,
  set,
  intTime,
  floatTime,
  timestamp
];

// node_modules/yaml/browser/dist/schema/tags.js
var schemas = /* @__PURE__ */ new Map([
  ["core", schema],
  ["failsafe", [map, seq, string]],
  ["json", schema2],
  ["yaml11", schema3],
  ["yaml-1.1", schema3]
]);
var tagsByName = {
  binary,
  bool: boolTag,
  float,
  floatExp,
  floatNaN,
  floatTime,
  int,
  intHex,
  intOct,
  intTime,
  map,
  merge,
  null: nullTag,
  omap,
  pairs,
  seq,
  set,
  timestamp
};
var coreKnownTags = {
  "tag:yaml.org,2002:binary": binary,
  "tag:yaml.org,2002:merge": merge,
  "tag:yaml.org,2002:omap": omap,
  "tag:yaml.org,2002:pairs": pairs,
  "tag:yaml.org,2002:set": set,
  "tag:yaml.org,2002:timestamp": timestamp
};
function getTags(customTags, schemaName, addMergeTag) {
  const schemaTags = schemas.get(schemaName);
  if (schemaTags && !customTags) {
    return addMergeTag && !schemaTags.includes(merge) ? schemaTags.concat(merge) : schemaTags.slice();
  }
  let tags = schemaTags;
  if (!tags) {
    if (Array.isArray(customTags))
      tags = [];
    else {
      const keys = Array.from(schemas.keys()).filter((key) => key !== "yaml11").map((key) => JSON.stringify(key)).join(", ");
      throw new Error(`Unknown schema "${schemaName}"; use one of ${keys} or define customTags array`);
    }
  }
  if (Array.isArray(customTags)) {
    for (const tag of customTags)
      tags = tags.concat(tag);
  } else if (typeof customTags === "function") {
    tags = customTags(tags.slice());
  }
  if (addMergeTag)
    tags = tags.concat(merge);
  return tags.reduce((tags2, tag) => {
    const tagObj = typeof tag === "string" ? tagsByName[tag] : tag;
    if (!tagObj) {
      const tagName = JSON.stringify(tag);
      const keys = Object.keys(tagsByName).map((key) => JSON.stringify(key)).join(", ");
      throw new Error(`Unknown custom tag ${tagName}; use one of ${keys}`);
    }
    if (!tags2.includes(tagObj))
      tags2.push(tagObj);
    return tags2;
  }, []);
}

// node_modules/yaml/browser/dist/schema/Schema.js
var sortMapEntriesByKey = (a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
var Schema = class _Schema {
  constructor({ compat, customTags, merge: merge2, resolveKnownTags, schema: schema4, sortMapEntries, toStringDefaults }) {
    this.compat = Array.isArray(compat) ? getTags(compat, "compat") : compat ? getTags(null, compat) : null;
    this.name = typeof schema4 === "string" && schema4 || "core";
    this.knownTags = resolveKnownTags ? coreKnownTags : {};
    this.tags = getTags(customTags, this.name, merge2);
    this.toStringOptions = toStringDefaults ?? null;
    Object.defineProperty(this, MAP, { value: map });
    Object.defineProperty(this, SCALAR, { value: string });
    Object.defineProperty(this, SEQ, { value: seq });
    this.sortMapEntries = typeof sortMapEntries === "function" ? sortMapEntries : sortMapEntries === true ? sortMapEntriesByKey : null;
  }
  clone() {
    const copy = Object.create(_Schema.prototype, Object.getOwnPropertyDescriptors(this));
    copy.tags = this.tags.slice();
    return copy;
  }
};

// node_modules/yaml/browser/dist/stringify/stringifyDocument.js
function stringifyDocument(doc, options) {
  const lines = [];
  let hasDirectives = options.directives === true;
  if (options.directives !== false && doc.directives) {
    const dir = doc.directives.toString(doc);
    if (dir) {
      lines.push(dir);
      hasDirectives = true;
    } else if (doc.directives.docStart)
      hasDirectives = true;
  }
  if (hasDirectives)
    lines.push("---");
  const ctx = createStringifyContext(doc, options);
  const { commentString } = ctx.options;
  if (doc.commentBefore) {
    if (lines.length !== 1)
      lines.unshift("");
    const cs = commentString(doc.commentBefore);
    lines.unshift(indentComment(cs, ""));
  }
  let chompKeep = false;
  let contentComment = null;
  if (doc.contents) {
    if (isNode(doc.contents)) {
      if (doc.contents.spaceBefore && hasDirectives)
        lines.push("");
      if (doc.contents.commentBefore) {
        const cs = commentString(doc.contents.commentBefore);
        lines.push(indentComment(cs, ""));
      }
      ctx.forceBlockIndent = !!doc.comment;
      contentComment = doc.contents.comment;
    }
    const onChompKeep = contentComment ? void 0 : () => chompKeep = true;
    let body = stringify(doc.contents, ctx, () => contentComment = null, onChompKeep);
    if (contentComment)
      body += lineComment(body, "", commentString(contentComment));
    if ((body[0] === "|" || body[0] === ">") && lines[lines.length - 1] === "---") {
      lines[lines.length - 1] = `--- ${body}`;
    } else
      lines.push(body);
  } else {
    lines.push(stringify(doc.contents, ctx));
  }
  if (doc.directives?.docEnd) {
    if (doc.comment) {
      const cs = commentString(doc.comment);
      if (cs.includes("\n")) {
        lines.push("...");
        lines.push(indentComment(cs, ""));
      } else {
        lines.push(`... ${cs}`);
      }
    } else {
      lines.push("...");
    }
  } else {
    let dc = doc.comment;
    if (dc && chompKeep)
      dc = dc.replace(/^\n+/, "");
    if (dc) {
      if ((!chompKeep || contentComment) && lines[lines.length - 1] !== "")
        lines.push("");
      lines.push(indentComment(commentString(dc), ""));
    }
  }
  return lines.join("\n") + "\n";
}

// node_modules/yaml/browser/dist/doc/Document.js
var Document = class _Document {
  constructor(value, replacer, options) {
    this.commentBefore = null;
    this.comment = null;
    this.errors = [];
    this.warnings = [];
    Object.defineProperty(this, NODE_TYPE, { value: DOC });
    let _replacer = null;
    if (typeof replacer === "function" || Array.isArray(replacer)) {
      _replacer = replacer;
    } else if (options === void 0 && replacer) {
      options = replacer;
      replacer = void 0;
    }
    const opt = Object.assign({
      intAsBigInt: false,
      keepSourceTokens: false,
      logLevel: "warn",
      prettyErrors: true,
      strict: true,
      stringKeys: false,
      uniqueKeys: true,
      version: "1.2"
    }, options);
    this.options = opt;
    let { version } = opt;
    if (options?._directives) {
      this.directives = options._directives.atDocument();
      if (this.directives.yaml.explicit)
        version = this.directives.yaml.version;
    } else
      this.directives = new Directives({ version });
    this.setSchema(version, options);
    this.contents = value === void 0 ? null : this.createNode(value, _replacer, options);
  }
  /**
   * Create a deep copy of this Document and its contents.
   *
   * Custom Node values that inherit from `Object` still refer to their original instances.
   */
  clone() {
    const copy = Object.create(_Document.prototype, {
      [NODE_TYPE]: { value: DOC }
    });
    copy.commentBefore = this.commentBefore;
    copy.comment = this.comment;
    copy.errors = this.errors.slice();
    copy.warnings = this.warnings.slice();
    copy.options = Object.assign({}, this.options);
    if (this.directives)
      copy.directives = this.directives.clone();
    copy.schema = this.schema.clone();
    copy.contents = isNode(this.contents) ? this.contents.clone(copy.schema) : this.contents;
    if (this.range)
      copy.range = this.range.slice();
    return copy;
  }
  /** Adds a value to the document. */
  add(value) {
    if (assertCollection(this.contents))
      this.contents.add(value);
  }
  /** Adds a value to the document. */
  addIn(path6, value) {
    if (assertCollection(this.contents))
      this.contents.addIn(path6, value);
  }
  /**
   * Create a new `Alias` node, ensuring that the target `node` has the required anchor.
   *
   * If `node` already has an anchor, `name` is ignored.
   * Otherwise, the `node.anchor` value will be set to `name`,
   * or if an anchor with that name is already present in the document,
   * `name` will be used as a prefix for a new unique anchor.
   * If `name` is undefined, the generated anchor will use 'a' as a prefix.
   */
  createAlias(node, name) {
    if (!node.anchor) {
      const prev = anchorNames(this);
      node.anchor = // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
      !name || prev.has(name) ? findNewAnchor(name || "a", prev) : name;
    }
    return new Alias(node.anchor);
  }
  createNode(value, replacer, options) {
    let _replacer = void 0;
    if (typeof replacer === "function") {
      value = replacer.call({ "": value }, "", value);
      _replacer = replacer;
    } else if (Array.isArray(replacer)) {
      const keyToStr = (v) => typeof v === "number" || v instanceof String || v instanceof Number;
      const asStr = replacer.filter(keyToStr).map(String);
      if (asStr.length > 0)
        replacer = replacer.concat(asStr);
      _replacer = replacer;
    } else if (options === void 0 && replacer) {
      options = replacer;
      replacer = void 0;
    }
    const { aliasDuplicateObjects, anchorPrefix, flow, keepUndefined, onTagObj, tag } = options ?? {};
    const { onAnchor, setAnchors, sourceObjects } = createNodeAnchors(
      this,
      // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
      anchorPrefix || "a"
    );
    const ctx = {
      aliasDuplicateObjects: aliasDuplicateObjects ?? true,
      keepUndefined: keepUndefined ?? false,
      onAnchor,
      onTagObj,
      replacer: _replacer,
      schema: this.schema,
      sourceObjects
    };
    const node = createNode(value, tag, ctx);
    if (flow && isCollection(node))
      node.flow = true;
    setAnchors();
    return node;
  }
  /**
   * Convert a key and a value into a `Pair` using the current schema,
   * recursively wrapping all values as `Scalar` or `Collection` nodes.
   */
  createPair(key, value, options = {}) {
    const k = this.createNode(key, null, options);
    const v = this.createNode(value, null, options);
    return new Pair(k, v);
  }
  /**
   * Removes a value from the document.
   * @returns `true` if the item was found and removed.
   */
  delete(key) {
    return assertCollection(this.contents) ? this.contents.delete(key) : false;
  }
  /**
   * Removes a value from the document.
   * @returns `true` if the item was found and removed.
   */
  deleteIn(path6) {
    if (isEmptyPath(path6)) {
      if (this.contents == null)
        return false;
      this.contents = null;
      return true;
    }
    return assertCollection(this.contents) ? this.contents.deleteIn(path6) : false;
  }
  /**
   * Returns item at `key`, or `undefined` if not found. By default unwraps
   * scalar values from their surrounding node; to disable set `keepScalar` to
   * `true` (collections are always returned intact).
   */
  get(key, keepScalar) {
    return isCollection(this.contents) ? this.contents.get(key, keepScalar) : void 0;
  }
  /**
   * Returns item at `path`, or `undefined` if not found. By default unwraps
   * scalar values from their surrounding node; to disable set `keepScalar` to
   * `true` (collections are always returned intact).
   */
  getIn(path6, keepScalar) {
    if (isEmptyPath(path6))
      return !keepScalar && isScalar(this.contents) ? this.contents.value : this.contents;
    return isCollection(this.contents) ? this.contents.getIn(path6, keepScalar) : void 0;
  }
  /**
   * Checks if the document includes a value with the key `key`.
   */
  has(key) {
    return isCollection(this.contents) ? this.contents.has(key) : false;
  }
  /**
   * Checks if the document includes a value at `path`.
   */
  hasIn(path6) {
    if (isEmptyPath(path6))
      return this.contents !== void 0;
    return isCollection(this.contents) ? this.contents.hasIn(path6) : false;
  }
  /**
   * Sets a value in this document. For `!!set`, `value` needs to be a
   * boolean to add/remove the item from the set.
   */
  set(key, value) {
    if (this.contents == null) {
      this.contents = collectionFromPath(this.schema, [key], value);
    } else if (assertCollection(this.contents)) {
      this.contents.set(key, value);
    }
  }
  /**
   * Sets a value in this document. For `!!set`, `value` needs to be a
   * boolean to add/remove the item from the set.
   */
  setIn(path6, value) {
    if (isEmptyPath(path6)) {
      this.contents = value;
    } else if (this.contents == null) {
      this.contents = collectionFromPath(this.schema, Array.from(path6), value);
    } else if (assertCollection(this.contents)) {
      this.contents.setIn(path6, value);
    }
  }
  /**
   * Change the YAML version and schema used by the document.
   * A `null` version disables support for directives, explicit tags, anchors, and aliases.
   * It also requires the `schema` option to be given as a `Schema` instance value.
   *
   * Overrides all previously set schema options.
   */
  setSchema(version, options = {}) {
    if (typeof version === "number")
      version = String(version);
    let opt;
    switch (version) {
      case "1.1":
        if (this.directives)
          this.directives.yaml.version = "1.1";
        else
          this.directives = new Directives({ version: "1.1" });
        opt = { resolveKnownTags: false, schema: "yaml-1.1" };
        break;
      case "1.2":
      case "next":
        if (this.directives)
          this.directives.yaml.version = version;
        else
          this.directives = new Directives({ version });
        opt = { resolveKnownTags: true, schema: "core" };
        break;
      case null:
        if (this.directives)
          delete this.directives;
        opt = null;
        break;
      default: {
        const sv = JSON.stringify(version);
        throw new Error(`Expected '1.1', '1.2' or null as first argument, but found: ${sv}`);
      }
    }
    if (options.schema instanceof Object)
      this.schema = options.schema;
    else if (opt)
      this.schema = new Schema(Object.assign(opt, options));
    else
      throw new Error(`With a null YAML version, the { schema: Schema } option is required`);
  }
  // json & jsonArg are only used from toJSON()
  toJS({ json, jsonArg, mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
    const ctx = {
      anchors: /* @__PURE__ */ new Map(),
      doc: this,
      keep: !json,
      mapAsMap: mapAsMap === true,
      mapKeyWarned: false,
      maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
    };
    const res = toJS(this.contents, jsonArg ?? "", ctx);
    if (typeof onAnchor === "function")
      for (const { count, res: res2 } of ctx.anchors.values())
        onAnchor(res2, count);
    return typeof reviver === "function" ? applyReviver(reviver, { "": res }, "", res) : res;
  }
  /**
   * A JSON representation of the document `contents`.
   *
   * @param jsonArg Used by `JSON.stringify` to indicate the array index or
   *   property name.
   */
  toJSON(jsonArg, onAnchor) {
    return this.toJS({ json: true, jsonArg, mapAsMap: false, onAnchor });
  }
  /** A YAML representation of the document. */
  toString(options = {}) {
    if (this.errors.length > 0)
      throw new Error("Document with errors cannot be stringified");
    if ("indent" in options && (!Number.isInteger(options.indent) || Number(options.indent) <= 0)) {
      const s = JSON.stringify(options.indent);
      throw new Error(`"indent" option must be a positive integer, not ${s}`);
    }
    return stringifyDocument(this, options);
  }
};
function assertCollection(contents) {
  if (isCollection(contents))
    return true;
  throw new Error("Expected a YAML collection as document contents");
}

// node_modules/yaml/browser/dist/errors.js
var YAMLError = class extends Error {
  constructor(name, pos, code, message) {
    super();
    this.name = name;
    this.code = code;
    this.message = message;
    this.pos = pos;
  }
};
var YAMLParseError = class extends YAMLError {
  constructor(pos, code, message) {
    super("YAMLParseError", pos, code, message);
  }
};
var YAMLWarning = class extends YAMLError {
  constructor(pos, code, message) {
    super("YAMLWarning", pos, code, message);
  }
};
var prettifyError = (src, lc) => (error) => {
  if (error.pos[0] === -1)
    return;
  error.linePos = error.pos.map((pos) => lc.linePos(pos));
  const { line, col } = error.linePos[0];
  error.message += ` at line ${line}, column ${col}`;
  let ci = col - 1;
  let lineStr = src.substring(lc.lineStarts[line - 1], lc.lineStarts[line]).replace(/[\n\r]+$/, "");
  if (ci >= 60 && lineStr.length > 80) {
    const trimStart = Math.min(ci - 39, lineStr.length - 79);
    lineStr = "\u2026" + lineStr.substring(trimStart);
    ci -= trimStart - 1;
  }
  if (lineStr.length > 80)
    lineStr = lineStr.substring(0, 79) + "\u2026";
  if (line > 1 && /^ *$/.test(lineStr.substring(0, ci))) {
    let prev = src.substring(lc.lineStarts[line - 2], lc.lineStarts[line - 1]);
    if (prev.length > 80)
      prev = prev.substring(0, 79) + "\u2026\n";
    lineStr = prev + lineStr;
  }
  if (/[^ ]/.test(lineStr)) {
    let count = 1;
    const end = error.linePos[1];
    if (end?.line === line && end.col > col) {
      count = Math.max(1, Math.min(end.col - col, 80 - ci));
    }
    const pointer = " ".repeat(ci) + "^".repeat(count);
    error.message += `:

${lineStr}
${pointer}
`;
  }
};

// node_modules/yaml/browser/dist/compose/resolve-props.js
function resolveProps(tokens, { flow, indicator, next, offset, onError, parentIndent, startOnNewline }) {
  let spaceBefore = false;
  let atNewline = startOnNewline;
  let hasSpace = startOnNewline;
  let comment = "";
  let commentSep = "";
  let hasNewline = false;
  let reqSpace = false;
  let tab = null;
  let anchor = null;
  let tag = null;
  let newlineAfterProp = null;
  let comma = null;
  let found = null;
  let start = null;
  for (const token of tokens) {
    if (reqSpace) {
      if (token.type !== "space" && token.type !== "newline" && token.type !== "comma")
        onError(token.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
      reqSpace = false;
    }
    if (tab) {
      if (atNewline && token.type !== "comment" && token.type !== "newline") {
        onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
      }
      tab = null;
    }
    switch (token.type) {
      case "space":
        if (!flow && (indicator !== "doc-start" || next?.type !== "flow-collection") && token.source.includes("	")) {
          tab = token;
        }
        hasSpace = true;
        break;
      case "comment": {
        if (!hasSpace)
          onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
        const cb = token.source.substring(1) || " ";
        if (!comment)
          comment = cb;
        else
          comment += commentSep + cb;
        commentSep = "";
        atNewline = false;
        break;
      }
      case "newline":
        if (atNewline) {
          if (comment)
            comment += token.source;
          else if (!found || indicator !== "seq-item-ind")
            spaceBefore = true;
        } else
          commentSep += token.source;
        atNewline = true;
        hasNewline = true;
        if (anchor || tag)
          newlineAfterProp = token;
        hasSpace = true;
        break;
      case "anchor":
        if (anchor)
          onError(token, "MULTIPLE_ANCHORS", "A node can have at most one anchor");
        if (token.source.endsWith(":"))
          onError(token.offset + token.source.length - 1, "BAD_ALIAS", "Anchor ending in : is ambiguous", true);
        anchor = token;
        start ?? (start = token.offset);
        atNewline = false;
        hasSpace = false;
        reqSpace = true;
        break;
      case "tag": {
        if (tag)
          onError(token, "MULTIPLE_TAGS", "A node can have at most one tag");
        tag = token;
        start ?? (start = token.offset);
        atNewline = false;
        hasSpace = false;
        reqSpace = true;
        break;
      }
      case indicator:
        if (anchor || tag)
          onError(token, "BAD_PROP_ORDER", `Anchors and tags must be after the ${token.source} indicator`);
        if (found)
          onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.source} in ${flow ?? "collection"}`);
        found = token;
        atNewline = indicator === "seq-item-ind" || indicator === "explicit-key-ind";
        hasSpace = false;
        break;
      case "comma":
        if (flow) {
          if (comma)
            onError(token, "UNEXPECTED_TOKEN", `Unexpected , in ${flow}`);
          comma = token;
          atNewline = false;
          hasSpace = false;
          break;
        }
      // else fallthrough
      default:
        onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.type} token`);
        atNewline = false;
        hasSpace = false;
    }
  }
  const last = tokens[tokens.length - 1];
  const end = last ? last.offset + last.source.length : offset;
  if (reqSpace && next && next.type !== "space" && next.type !== "newline" && next.type !== "comma" && (next.type !== "scalar" || next.source !== "")) {
    onError(next.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
  }
  if (tab && (atNewline && tab.indent <= parentIndent || next?.type === "block-map" || next?.type === "block-seq"))
    onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
  return {
    comma,
    found,
    spaceBefore,
    comment,
    hasNewline,
    anchor,
    tag,
    newlineAfterProp,
    end,
    start: start ?? end
  };
}

// node_modules/yaml/browser/dist/compose/util-contains-newline.js
function containsNewline(key) {
  if (!key)
    return null;
  switch (key.type) {
    case "alias":
    case "scalar":
    case "double-quoted-scalar":
    case "single-quoted-scalar":
      if (key.source.includes("\n"))
        return true;
      if (key.end) {
        for (const st of key.end)
          if (st.type === "newline")
            return true;
      }
      return false;
    case "flow-collection":
      for (const it of key.items) {
        for (const st of it.start)
          if (st.type === "newline")
            return true;
        if (it.sep) {
          for (const st of it.sep)
            if (st.type === "newline")
              return true;
        }
        if (containsNewline(it.key) || containsNewline(it.value))
          return true;
      }
      return false;
    default:
      return true;
  }
}

// node_modules/yaml/browser/dist/compose/util-flow-indent-check.js
function flowIndentCheck(indent, fc, onError) {
  if (fc?.type === "flow-collection") {
    const end = fc.end[0];
    if (end.indent === indent && (end.source === "]" || end.source === "}") && containsNewline(fc)) {
      const msg = "Flow end indicator should be more indented than parent";
      onError(end, "BAD_INDENT", msg, true);
    }
  }
}

// node_modules/yaml/browser/dist/compose/util-map-includes.js
function mapIncludes(ctx, items, search) {
  const { uniqueKeys } = ctx.options;
  if (uniqueKeys === false)
    return false;
  const isEqual = typeof uniqueKeys === "function" ? uniqueKeys : (a, b) => a === b || isScalar(a) && isScalar(b) && a.value === b.value;
  return items.some((pair) => isEqual(pair.key, search));
}

// node_modules/yaml/browser/dist/compose/resolve-block-map.js
var startColMsg = "All mapping items must start at the same column";
function resolveBlockMap({ composeNode: composeNode2, composeEmptyNode: composeEmptyNode2 }, ctx, bm, onError, tag) {
  const NodeClass = tag?.nodeClass ?? YAMLMap;
  const map2 = new NodeClass(ctx.schema);
  if (ctx.atRoot)
    ctx.atRoot = false;
  let offset = bm.offset;
  let commentEnd = null;
  for (const collItem of bm.items) {
    const { start, key, sep, value } = collItem;
    const keyProps = resolveProps(start, {
      indicator: "explicit-key-ind",
      next: key ?? sep?.[0],
      offset,
      onError,
      parentIndent: bm.indent,
      startOnNewline: true
    });
    const implicitKey = !keyProps.found;
    if (implicitKey) {
      if (key) {
        if (key.type === "block-seq")
          onError(offset, "BLOCK_AS_IMPLICIT_KEY", "A block sequence may not be used as an implicit map key");
        else if ("indent" in key && key.indent !== bm.indent)
          onError(offset, "BAD_INDENT", startColMsg);
      }
      if (!keyProps.anchor && !keyProps.tag && !sep) {
        commentEnd = keyProps.end;
        if (keyProps.comment) {
          if (map2.comment)
            map2.comment += "\n" + keyProps.comment;
          else
            map2.comment = keyProps.comment;
        }
        continue;
      }
      if (keyProps.newlineAfterProp || containsNewline(key)) {
        onError(key ?? start[start.length - 1], "MULTILINE_IMPLICIT_KEY", "Implicit keys need to be on a single line");
      }
    } else if (keyProps.found?.indent !== bm.indent) {
      onError(offset, "BAD_INDENT", startColMsg);
    }
    ctx.atKey = true;
    const keyStart = keyProps.end;
    const keyNode = key ? composeNode2(ctx, key, keyProps, onError) : composeEmptyNode2(ctx, keyStart, start, null, keyProps, onError);
    if (ctx.schema.compat)
      flowIndentCheck(bm.indent, key, onError);
    ctx.atKey = false;
    if (mapIncludes(ctx, map2.items, keyNode))
      onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
    const valueProps = resolveProps(sep ?? [], {
      indicator: "map-value-ind",
      next: value,
      offset: keyNode.range[2],
      onError,
      parentIndent: bm.indent,
      startOnNewline: !key || key.type === "block-scalar"
    });
    offset = valueProps.end;
    if (valueProps.found) {
      if (implicitKey) {
        if (value?.type === "block-map" && !valueProps.hasNewline)
          onError(offset, "BLOCK_AS_IMPLICIT_KEY", "Nested mappings are not allowed in compact mappings");
        if (ctx.options.strict && keyProps.start < valueProps.found.offset - 1024)
          onError(keyNode.range, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit block mapping key");
      }
      const valueNode = value ? composeNode2(ctx, value, valueProps, onError) : composeEmptyNode2(ctx, offset, sep, null, valueProps, onError);
      if (ctx.schema.compat)
        flowIndentCheck(bm.indent, value, onError);
      offset = valueNode.range[2];
      const pair = new Pair(keyNode, valueNode);
      if (ctx.options.keepSourceTokens)
        pair.srcToken = collItem;
      map2.items.push(pair);
    } else {
      if (implicitKey)
        onError(keyNode.range, "MISSING_CHAR", "Implicit map keys need to be followed by map values");
      if (valueProps.comment) {
        if (keyNode.comment)
          keyNode.comment += "\n" + valueProps.comment;
        else
          keyNode.comment = valueProps.comment;
      }
      const pair = new Pair(keyNode);
      if (ctx.options.keepSourceTokens)
        pair.srcToken = collItem;
      map2.items.push(pair);
    }
  }
  if (commentEnd && commentEnd < offset)
    onError(commentEnd, "IMPOSSIBLE", "Map comment with trailing content");
  map2.range = [bm.offset, offset, commentEnd ?? offset];
  return map2;
}

// node_modules/yaml/browser/dist/compose/resolve-block-seq.js
function resolveBlockSeq({ composeNode: composeNode2, composeEmptyNode: composeEmptyNode2 }, ctx, bs, onError, tag) {
  const NodeClass = tag?.nodeClass ?? YAMLSeq;
  const seq2 = new NodeClass(ctx.schema);
  if (ctx.atRoot)
    ctx.atRoot = false;
  if (ctx.atKey)
    ctx.atKey = false;
  let offset = bs.offset;
  let commentEnd = null;
  for (const { start, value } of bs.items) {
    const props = resolveProps(start, {
      indicator: "seq-item-ind",
      next: value,
      offset,
      onError,
      parentIndent: bs.indent,
      startOnNewline: true
    });
    if (!props.found) {
      if (props.anchor || props.tag || value) {
        if (value?.type === "block-seq")
          onError(props.end, "BAD_INDENT", "All sequence items must start at the same column");
        else
          onError(offset, "MISSING_CHAR", "Sequence item without - indicator");
      } else {
        commentEnd = props.end;
        if (props.comment)
          seq2.comment = props.comment;
        continue;
      }
    }
    const node = value ? composeNode2(ctx, value, props, onError) : composeEmptyNode2(ctx, props.end, start, null, props, onError);
    if (ctx.schema.compat)
      flowIndentCheck(bs.indent, value, onError);
    offset = node.range[2];
    seq2.items.push(node);
  }
  seq2.range = [bs.offset, offset, commentEnd ?? offset];
  return seq2;
}

// node_modules/yaml/browser/dist/compose/resolve-end.js
function resolveEnd(end, offset, reqSpace, onError) {
  let comment = "";
  if (end) {
    let hasSpace = false;
    let sep = "";
    for (const token of end) {
      const { source, type } = token;
      switch (type) {
        case "space":
          hasSpace = true;
          break;
        case "comment": {
          if (reqSpace && !hasSpace)
            onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
          const cb = source.substring(1) || " ";
          if (!comment)
            comment = cb;
          else
            comment += sep + cb;
          sep = "";
          break;
        }
        case "newline":
          if (comment)
            sep += source;
          hasSpace = true;
          break;
        default:
          onError(token, "UNEXPECTED_TOKEN", `Unexpected ${type} at node end`);
      }
      offset += source.length;
    }
  }
  return { comment, offset };
}

// node_modules/yaml/browser/dist/compose/resolve-flow-collection.js
var blockMsg = "Block collections are not allowed within flow collections";
var isBlock = (token) => token && (token.type === "block-map" || token.type === "block-seq");
function resolveFlowCollection({ composeNode: composeNode2, composeEmptyNode: composeEmptyNode2 }, ctx, fc, onError, tag) {
  const isMap3 = fc.start.source === "{";
  const fcName = isMap3 ? "flow map" : "flow sequence";
  const NodeClass = tag?.nodeClass ?? (isMap3 ? YAMLMap : YAMLSeq);
  const coll = new NodeClass(ctx.schema);
  coll.flow = true;
  const atRoot = ctx.atRoot;
  if (atRoot)
    ctx.atRoot = false;
  if (ctx.atKey)
    ctx.atKey = false;
  let offset = fc.offset + fc.start.source.length;
  for (let i = 0; i < fc.items.length; ++i) {
    const collItem = fc.items[i];
    const { start, key, sep, value } = collItem;
    const props = resolveProps(start, {
      flow: fcName,
      indicator: "explicit-key-ind",
      next: key ?? sep?.[0],
      offset,
      onError,
      parentIndent: fc.indent,
      startOnNewline: false
    });
    if (!props.found) {
      if (!props.anchor && !props.tag && !sep && !value) {
        if (i === 0 && props.comma)
          onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
        else if (i < fc.items.length - 1)
          onError(props.start, "UNEXPECTED_TOKEN", `Unexpected empty item in ${fcName}`);
        if (props.comment) {
          if (coll.comment)
            coll.comment += "\n" + props.comment;
          else
            coll.comment = props.comment;
        }
        offset = props.end;
        continue;
      }
      if (!isMap3 && ctx.options.strict && containsNewline(key))
        onError(
          key,
          // checked by containsNewline()
          "MULTILINE_IMPLICIT_KEY",
          "Implicit keys of flow sequence pairs need to be on a single line"
        );
    }
    if (i === 0) {
      if (props.comma)
        onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
    } else {
      if (!props.comma)
        onError(props.start, "MISSING_CHAR", `Missing , between ${fcName} items`);
      if (props.comment) {
        let prevItemComment = "";
        loop: for (const st of start) {
          switch (st.type) {
            case "comma":
            case "space":
              break;
            case "comment":
              prevItemComment = st.source.substring(1);
              break loop;
            default:
              break loop;
          }
        }
        if (prevItemComment) {
          let prev = coll.items[coll.items.length - 1];
          if (isPair(prev))
            prev = prev.value ?? prev.key;
          if (prev.comment)
            prev.comment += "\n" + prevItemComment;
          else
            prev.comment = prevItemComment;
          props.comment = props.comment.substring(prevItemComment.length + 1);
        }
      }
    }
    if (!isMap3 && !sep && !props.found) {
      const valueNode = value ? composeNode2(ctx, value, props, onError) : composeEmptyNode2(ctx, props.end, sep, null, props, onError);
      coll.items.push(valueNode);
      offset = valueNode.range[2];
      if (isBlock(value))
        onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
    } else {
      ctx.atKey = true;
      const keyStart = props.end;
      const keyNode = key ? composeNode2(ctx, key, props, onError) : composeEmptyNode2(ctx, keyStart, start, null, props, onError);
      if (isBlock(key))
        onError(keyNode.range, "BLOCK_IN_FLOW", blockMsg);
      ctx.atKey = false;
      const valueProps = resolveProps(sep ?? [], {
        flow: fcName,
        indicator: "map-value-ind",
        next: value,
        offset: keyNode.range[2],
        onError,
        parentIndent: fc.indent,
        startOnNewline: false
      });
      if (valueProps.found) {
        if (!isMap3 && !props.found && ctx.options.strict) {
          if (sep)
            for (const st of sep) {
              if (st === valueProps.found)
                break;
              if (st.type === "newline") {
                onError(st, "MULTILINE_IMPLICIT_KEY", "Implicit keys of flow sequence pairs need to be on a single line");
                break;
              }
            }
          if (props.start < valueProps.found.offset - 1024)
            onError(valueProps.found, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit flow sequence key");
        }
      } else if (value) {
        if ("source" in value && value.source?.[0] === ":")
          onError(value, "MISSING_CHAR", `Missing space after : in ${fcName}`);
        else
          onError(valueProps.start, "MISSING_CHAR", `Missing , or : between ${fcName} items`);
      }
      const valueNode = value ? composeNode2(ctx, value, valueProps, onError) : valueProps.found ? composeEmptyNode2(ctx, valueProps.end, sep, null, valueProps, onError) : null;
      if (valueNode) {
        if (isBlock(value))
          onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
      } else if (valueProps.comment) {
        if (keyNode.comment)
          keyNode.comment += "\n" + valueProps.comment;
        else
          keyNode.comment = valueProps.comment;
      }
      const pair = new Pair(keyNode, valueNode);
      if (ctx.options.keepSourceTokens)
        pair.srcToken = collItem;
      if (isMap3) {
        const map2 = coll;
        if (mapIncludes(ctx, map2.items, keyNode))
          onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
        map2.items.push(pair);
      } else {
        const map2 = new YAMLMap(ctx.schema);
        map2.flow = true;
        map2.items.push(pair);
        const endRange = (valueNode ?? keyNode).range;
        map2.range = [keyNode.range[0], endRange[1], endRange[2]];
        coll.items.push(map2);
      }
      offset = valueNode ? valueNode.range[2] : valueProps.end;
    }
  }
  const expectedEnd = isMap3 ? "}" : "]";
  const [ce, ...ee] = fc.end;
  let cePos = offset;
  if (ce?.source === expectedEnd)
    cePos = ce.offset + ce.source.length;
  else {
    const name = fcName[0].toUpperCase() + fcName.substring(1);
    const msg = atRoot ? `${name} must end with a ${expectedEnd}` : `${name} in block collection must be sufficiently indented and end with a ${expectedEnd}`;
    onError(offset, atRoot ? "MISSING_CHAR" : "BAD_INDENT", msg);
    if (ce && ce.source.length !== 1)
      ee.unshift(ce);
  }
  if (ee.length > 0) {
    const end = resolveEnd(ee, cePos, ctx.options.strict, onError);
    if (end.comment) {
      if (coll.comment)
        coll.comment += "\n" + end.comment;
      else
        coll.comment = end.comment;
    }
    coll.range = [fc.offset, cePos, end.offset];
  } else {
    coll.range = [fc.offset, cePos, cePos];
  }
  return coll;
}

// node_modules/yaml/browser/dist/compose/compose-collection.js
function resolveCollection(CN2, ctx, token, onError, tagName, tag) {
  const coll = token.type === "block-map" ? resolveBlockMap(CN2, ctx, token, onError, tag) : token.type === "block-seq" ? resolveBlockSeq(CN2, ctx, token, onError, tag) : resolveFlowCollection(CN2, ctx, token, onError, tag);
  const Coll = coll.constructor;
  if (tagName === "!" || tagName === Coll.tagName) {
    coll.tag = Coll.tagName;
    return coll;
  }
  if (tagName)
    coll.tag = tagName;
  return coll;
}
function composeCollection(CN2, ctx, token, props, onError) {
  const tagToken = props.tag;
  const tagName = !tagToken ? null : ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg));
  if (token.type === "block-seq") {
    const { anchor, newlineAfterProp: nl } = props;
    const lastProp = anchor && tagToken ? anchor.offset > tagToken.offset ? anchor : tagToken : anchor ?? tagToken;
    if (lastProp && (!nl || nl.offset < lastProp.offset)) {
      const message = "Missing newline after block sequence props";
      onError(lastProp, "MISSING_CHAR", message);
    }
  }
  const expType = token.type === "block-map" ? "map" : token.type === "block-seq" ? "seq" : token.start.source === "{" ? "map" : "seq";
  if (!tagToken || !tagName || tagName === "!" || tagName === YAMLMap.tagName && expType === "map" || tagName === YAMLSeq.tagName && expType === "seq") {
    return resolveCollection(CN2, ctx, token, onError, tagName);
  }
  let tag = ctx.schema.tags.find((t) => t.tag === tagName && t.collection === expType);
  if (!tag) {
    const kt = ctx.schema.knownTags[tagName];
    if (kt?.collection === expType) {
      ctx.schema.tags.push(Object.assign({}, kt, { default: false }));
      tag = kt;
    } else {
      if (kt) {
        onError(tagToken, "BAD_COLLECTION_TYPE", `${kt.tag} used for ${expType} collection, but expects ${kt.collection ?? "scalar"}`, true);
      } else {
        onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, true);
      }
      return resolveCollection(CN2, ctx, token, onError, tagName);
    }
  }
  const coll = resolveCollection(CN2, ctx, token, onError, tagName, tag);
  const res = tag.resolve?.(coll, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg), ctx.options) ?? coll;
  const node = isNode(res) ? res : new Scalar(res);
  node.range = coll.range;
  node.tag = tagName;
  if (tag?.format)
    node.format = tag.format;
  return node;
}

// node_modules/yaml/browser/dist/compose/resolve-block-scalar.js
function resolveBlockScalar(ctx, scalar, onError) {
  const start = scalar.offset;
  const header = parseBlockScalarHeader(scalar, ctx.options.strict, onError);
  if (!header)
    return { value: "", type: null, comment: "", range: [start, start, start] };
  const type = header.mode === ">" ? Scalar.BLOCK_FOLDED : Scalar.BLOCK_LITERAL;
  const lines = scalar.source ? splitLines(scalar.source) : [];
  let chompStart = lines.length;
  for (let i = lines.length - 1; i >= 0; --i) {
    const content = lines[i][1];
    if (content === "" || content === "\r")
      chompStart = i;
    else
      break;
  }
  if (chompStart === 0) {
    const value2 = header.chomp === "+" && lines.length > 0 ? "\n".repeat(Math.max(1, lines.length - 1)) : "";
    let end2 = start + header.length;
    if (scalar.source)
      end2 += scalar.source.length;
    return { value: value2, type, comment: header.comment, range: [start, end2, end2] };
  }
  let trimIndent = scalar.indent + header.indent;
  let offset = scalar.offset + header.length;
  let contentStart = 0;
  for (let i = 0; i < chompStart; ++i) {
    const [indent, content] = lines[i];
    if (content === "" || content === "\r") {
      if (header.indent === 0 && indent.length > trimIndent)
        trimIndent = indent.length;
    } else {
      if (indent.length < trimIndent) {
        const message = "Block scalars with more-indented leading empty lines must use an explicit indentation indicator";
        onError(offset + indent.length, "MISSING_CHAR", message);
      }
      if (header.indent === 0)
        trimIndent = indent.length;
      contentStart = i;
      if (trimIndent === 0 && !ctx.atRoot) {
        const message = "Block scalar values in collections must be indented";
        onError(offset, "BAD_INDENT", message);
      }
      break;
    }
    offset += indent.length + content.length + 1;
  }
  for (let i = lines.length - 1; i >= chompStart; --i) {
    if (lines[i][0].length > trimIndent)
      chompStart = i + 1;
  }
  let value = "";
  let sep = "";
  let prevMoreIndented = false;
  for (let i = 0; i < contentStart; ++i)
    value += lines[i][0].slice(trimIndent) + "\n";
  for (let i = contentStart; i < chompStart; ++i) {
    let [indent, content] = lines[i];
    offset += indent.length + content.length + 1;
    const crlf = content[content.length - 1] === "\r";
    if (crlf)
      content = content.slice(0, -1);
    if (content && indent.length < trimIndent) {
      const src = header.indent ? "explicit indentation indicator" : "first line";
      const message = `Block scalar lines must not be less indented than their ${src}`;
      onError(offset - content.length - (crlf ? 2 : 1), "BAD_INDENT", message);
      indent = "";
    }
    if (type === Scalar.BLOCK_LITERAL) {
      value += sep + indent.slice(trimIndent) + content;
      sep = "\n";
    } else if (indent.length > trimIndent || content[0] === "	") {
      if (sep === " ")
        sep = "\n";
      else if (!prevMoreIndented && sep === "\n")
        sep = "\n\n";
      value += sep + indent.slice(trimIndent) + content;
      sep = "\n";
      prevMoreIndented = true;
    } else if (content === "") {
      if (sep === "\n")
        value += "\n";
      else
        sep = "\n";
    } else {
      value += sep + content;
      sep = " ";
      prevMoreIndented = false;
    }
  }
  switch (header.chomp) {
    case "-":
      break;
    case "+":
      for (let i = chompStart; i < lines.length; ++i)
        value += "\n" + lines[i][0].slice(trimIndent);
      if (value[value.length - 1] !== "\n")
        value += "\n";
      break;
    default:
      value += "\n";
  }
  const end = start + header.length + scalar.source.length;
  return { value, type, comment: header.comment, range: [start, end, end] };
}
function parseBlockScalarHeader({ offset, props }, strict, onError) {
  if (props[0].type !== "block-scalar-header") {
    onError(props[0], "IMPOSSIBLE", "Block scalar header not found");
    return null;
  }
  const { source } = props[0];
  const mode = source[0];
  let indent = 0;
  let chomp = "";
  let error = -1;
  for (let i = 1; i < source.length; ++i) {
    const ch = source[i];
    if (!chomp && (ch === "-" || ch === "+"))
      chomp = ch;
    else {
      const n = Number(ch);
      if (!indent && n)
        indent = n;
      else if (error === -1)
        error = offset + i;
    }
  }
  if (error !== -1)
    onError(error, "UNEXPECTED_TOKEN", `Block scalar header includes extra characters: ${source}`);
  let hasSpace = false;
  let comment = "";
  let length = source.length;
  for (let i = 1; i < props.length; ++i) {
    const token = props[i];
    switch (token.type) {
      case "space":
        hasSpace = true;
      // fallthrough
      case "newline":
        length += token.source.length;
        break;
      case "comment":
        if (strict && !hasSpace) {
          const message = "Comments must be separated from other tokens by white space characters";
          onError(token, "MISSING_CHAR", message);
        }
        length += token.source.length;
        comment = token.source.substring(1);
        break;
      case "error":
        onError(token, "UNEXPECTED_TOKEN", token.message);
        length += token.source.length;
        break;
      /* istanbul ignore next should not happen */
      default: {
        const message = `Unexpected token in block scalar header: ${token.type}`;
        onError(token, "UNEXPECTED_TOKEN", message);
        const ts = token.source;
        if (ts && typeof ts === "string")
          length += ts.length;
      }
    }
  }
  return { mode, indent, chomp, comment, length };
}
function splitLines(source) {
  const split = source.split(/\n( *)/);
  const first = split[0];
  const m = first.match(/^( *)/);
  const line0 = m?.[1] ? [m[1], first.slice(m[1].length)] : ["", first];
  const lines = [line0];
  for (let i = 1; i < split.length; i += 2)
    lines.push([split[i], split[i + 1]]);
  return lines;
}

// node_modules/yaml/browser/dist/compose/resolve-flow-scalar.js
function resolveFlowScalar(scalar, strict, onError) {
  const { offset, type, source, end } = scalar;
  let _type;
  let value;
  const _onError = (rel, code, msg) => onError(offset + rel, code, msg);
  switch (type) {
    case "scalar":
      _type = Scalar.PLAIN;
      value = plainValue(source, _onError);
      break;
    case "single-quoted-scalar":
      _type = Scalar.QUOTE_SINGLE;
      value = singleQuotedValue(source, _onError);
      break;
    case "double-quoted-scalar":
      _type = Scalar.QUOTE_DOUBLE;
      value = doubleQuotedValue(source, _onError);
      break;
    /* istanbul ignore next should not happen */
    default:
      onError(scalar, "UNEXPECTED_TOKEN", `Expected a flow scalar value, but found: ${type}`);
      return {
        value: "",
        type: null,
        comment: "",
        range: [offset, offset + source.length, offset + source.length]
      };
  }
  const valueEnd = offset + source.length;
  const re = resolveEnd(end, valueEnd, strict, onError);
  return {
    value,
    type: _type,
    comment: re.comment,
    range: [offset, valueEnd, re.offset]
  };
}
function plainValue(source, onError) {
  let badChar = "";
  switch (source[0]) {
    /* istanbul ignore next should not happen */
    case "	":
      badChar = "a tab character";
      break;
    case ",":
      badChar = "flow indicator character ,";
      break;
    case "%":
      badChar = "directive indicator character %";
      break;
    case "|":
    case ">": {
      badChar = `block scalar indicator ${source[0]}`;
      break;
    }
    case "@":
    case "`": {
      badChar = `reserved character ${source[0]}`;
      break;
    }
  }
  if (badChar)
    onError(0, "BAD_SCALAR_START", `Plain value cannot start with ${badChar}`);
  return unfoldLines(source);
}
function singleQuotedValue(source, onError) {
  if (source[source.length - 1] !== "'" || source.length === 1)
    onError(source.length, "MISSING_CHAR", "Missing closing 'quote");
  return unfoldLines(source.slice(1, -1)).replace(/''/g, "'");
}
function unfoldLines(source) {
  const line = /(.*?)\r?\n/sy;
  let match = line.exec(source);
  if (!match)
    return source;
  let trimEnd, trimBoth;
  try {
    trimEnd = new RegExp("(?<![ 	])[ 	]+$");
    trimBoth = new RegExp("^[ 	]+|(?<![ 	])[ 	]+$", "g");
  } catch {
    trimEnd = /[ \t]+$/;
    trimBoth = /^[ \t]+|[ \t]+$/g;
  }
  let res = match[1].replace(trimEnd, "");
  let sep = " ";
  let pos = line.lastIndex;
  while (match = line.exec(source)) {
    const lm = match[1].replace(trimBoth, "");
    if (lm === "") {
      if (sep === "\n")
        res += sep;
      else
        sep = "\n";
    } else {
      res += sep + lm;
      sep = " ";
    }
    pos = line.lastIndex;
  }
  const last = /[ \t]*(.*)/sy;
  last.lastIndex = pos;
  match = last.exec(source);
  return res + sep + (match?.[1] ?? "");
}
function doubleQuotedValue(source, onError) {
  let res = "";
  for (let i = 1; i < source.length - 1; ++i) {
    const ch = source[i];
    if (ch === "\r" && source[i + 1] === "\n")
      continue;
    if (ch === "\n") {
      const { fold, offset } = foldNewline(source, i);
      res += fold;
      i = offset;
    } else if (ch === "\\") {
      let next = source[++i];
      const cc = escapeCodes[next];
      if (cc)
        res += cc;
      else if (next === "\n") {
        next = source[i + 1];
        while (next === " " || next === "	")
          next = source[++i + 1];
      } else if (next === "\r" && source[i + 1] === "\n") {
        next = source[++i + 1];
        while (next === " " || next === "	")
          next = source[++i + 1];
      } else if (next === "x" || next === "u" || next === "U") {
        const length = next === "x" ? 2 : next === "u" ? 4 : 8;
        res += parseCharCode(source, i + 1, length, onError);
        i += length;
      } else {
        const raw = source.substr(i - 1, 2);
        onError(i - 1, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
        res += raw;
      }
    } else if (ch === " " || ch === "	") {
      const wsStart = i;
      let next = source[i + 1];
      while (next === " " || next === "	")
        next = source[++i + 1];
      if (next !== "\n" && !(next === "\r" && source[i + 2] === "\n"))
        res += i > wsStart ? source.slice(wsStart, i + 1) : ch;
    } else {
      res += ch;
    }
  }
  if (source[source.length - 1] !== '"' || source.length === 1)
    onError(source.length, "MISSING_CHAR", 'Missing closing "quote');
  return res;
}
function foldNewline(source, offset) {
  let fold = "";
  let ch = source[offset + 1];
  while (ch === " " || ch === "	" || ch === "\n" || ch === "\r") {
    if (ch === "\r" && source[offset + 2] !== "\n")
      break;
    if (ch === "\n")
      fold += "\n";
    offset += 1;
    ch = source[offset + 1];
  }
  if (!fold)
    fold = " ";
  return { fold, offset };
}
var escapeCodes = {
  "0": "\0",
  // null character
  a: "\x07",
  // bell character
  b: "\b",
  // backspace
  e: "\x1B",
  // escape character
  f: "\f",
  // form feed
  n: "\n",
  // line feed
  r: "\r",
  // carriage return
  t: "	",
  // horizontal tab
  v: "\v",
  // vertical tab
  N: "\x85",
  // Unicode next line
  _: "\xA0",
  // Unicode non-breaking space
  L: "\u2028",
  // Unicode line separator
  P: "\u2029",
  // Unicode paragraph separator
  " ": " ",
  '"': '"',
  "/": "/",
  "\\": "\\",
  "	": "	"
};
function parseCharCode(source, offset, length, onError) {
  const cc = source.substr(offset, length);
  const ok = cc.length === length && /^[0-9a-fA-F]+$/.test(cc);
  const code = ok ? parseInt(cc, 16) : NaN;
  try {
    return String.fromCodePoint(code);
  } catch {
    const raw = source.substr(offset - 2, length + 2);
    onError(offset - 2, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
    return raw;
  }
}

// node_modules/yaml/browser/dist/compose/compose-scalar.js
function composeScalar(ctx, token, tagToken, onError) {
  const { value, type, comment, range } = token.type === "block-scalar" ? resolveBlockScalar(ctx, token, onError) : resolveFlowScalar(token, ctx.options.strict, onError);
  const tagName = tagToken ? ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg)) : null;
  let tag;
  if (ctx.options.stringKeys && ctx.atKey) {
    tag = ctx.schema[SCALAR];
  } else if (tagName)
    tag = findScalarTagByName(ctx.schema, value, tagName, tagToken, onError);
  else if (token.type === "scalar")
    tag = findScalarTagByTest(ctx, value, token, onError);
  else
    tag = ctx.schema[SCALAR];
  let scalar;
  try {
    const res = tag.resolve(value, (msg) => onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg), ctx.options);
    scalar = isScalar(res) ? res : new Scalar(res);
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg);
    scalar = new Scalar(value);
  }
  scalar.range = range;
  scalar.source = value;
  if (type)
    scalar.type = type;
  if (tagName)
    scalar.tag = tagName;
  if (tag.format)
    scalar.format = tag.format;
  if (comment)
    scalar.comment = comment;
  return scalar;
}
function findScalarTagByName(schema4, value, tagName, tagToken, onError) {
  if (tagName === "!")
    return schema4[SCALAR];
  const matchWithTest = [];
  for (const tag of schema4.tags) {
    if (!tag.collection && tag.tag === tagName) {
      if (tag.default && tag.test)
        matchWithTest.push(tag);
      else
        return tag;
    }
  }
  for (const tag of matchWithTest)
    if (tag.test?.test(value))
      return tag;
  const kt = schema4.knownTags[tagName];
  if (kt && !kt.collection) {
    schema4.tags.push(Object.assign({}, kt, { default: false, test: void 0 }));
    return kt;
  }
  onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, tagName !== "tag:yaml.org,2002:str");
  return schema4[SCALAR];
}
function findScalarTagByTest({ atKey, directives: directives2, schema: schema4 }, value, token, onError) {
  const tag = schema4.tags.find((tag2) => (tag2.default === true || atKey && tag2.default === "key") && tag2.test?.test(value)) || schema4[SCALAR];
  if (schema4.compat) {
    const compat = schema4.compat.find((tag2) => tag2.default && tag2.test?.test(value)) ?? schema4[SCALAR];
    if (tag.tag !== compat.tag) {
      const ts = directives2.tagString(tag.tag);
      const cs = directives2.tagString(compat.tag);
      const msg = `Value may be parsed as either ${ts} or ${cs}`;
      onError(token, "TAG_RESOLVE_FAILED", msg, true);
    }
  }
  return tag;
}

// node_modules/yaml/browser/dist/compose/util-empty-scalar-position.js
function emptyScalarPosition(offset, before, pos) {
  if (before) {
    pos ?? (pos = before.length);
    for (let i = pos - 1; i >= 0; --i) {
      let st = before[i];
      switch (st.type) {
        case "space":
        case "comment":
        case "newline":
          offset -= st.source.length;
          continue;
      }
      st = before[++i];
      while (st?.type === "space") {
        offset += st.source.length;
        st = before[++i];
      }
      break;
    }
  }
  return offset;
}

// node_modules/yaml/browser/dist/compose/compose-node.js
var CN = { composeNode, composeEmptyNode };
function composeNode(ctx, token, props, onError) {
  const atKey = ctx.atKey;
  const { spaceBefore, comment, anchor, tag } = props;
  let node;
  let isSrcToken = true;
  switch (token.type) {
    case "alias":
      node = composeAlias(ctx, token, onError);
      if (anchor || tag)
        onError(token, "ALIAS_PROPS", "An alias node must not specify any properties");
      break;
    case "scalar":
    case "single-quoted-scalar":
    case "double-quoted-scalar":
    case "block-scalar":
      node = composeScalar(ctx, token, tag, onError);
      if (anchor)
        node.anchor = anchor.source.substring(1);
      break;
    case "block-map":
    case "block-seq":
    case "flow-collection":
      try {
        node = composeCollection(CN, ctx, token, props, onError);
        if (anchor)
          node.anchor = anchor.source.substring(1);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        onError(token, "RESOURCE_EXHAUSTION", message);
      }
      break;
    default: {
      const message = token.type === "error" ? token.message : `Unsupported token (type: ${token.type})`;
      onError(token, "UNEXPECTED_TOKEN", message);
      isSrcToken = false;
    }
  }
  node ?? (node = composeEmptyNode(ctx, token.offset, void 0, null, props, onError));
  if (anchor && node.anchor === "")
    onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
  if (atKey && ctx.options.stringKeys && (!isScalar(node) || typeof node.value !== "string" || node.tag && node.tag !== "tag:yaml.org,2002:str")) {
    const msg = "With stringKeys, all keys must be strings";
    onError(tag ?? token, "NON_STRING_KEY", msg);
  }
  if (spaceBefore)
    node.spaceBefore = true;
  if (comment) {
    if (token.type === "scalar" && token.source === "")
      node.comment = comment;
    else
      node.commentBefore = comment;
  }
  if (ctx.options.keepSourceTokens && isSrcToken)
    node.srcToken = token;
  return node;
}
function composeEmptyNode(ctx, offset, before, pos, { spaceBefore, comment, anchor, tag, end }, onError) {
  const token = {
    type: "scalar",
    offset: emptyScalarPosition(offset, before, pos),
    indent: -1,
    source: ""
  };
  const node = composeScalar(ctx, token, tag, onError);
  if (anchor) {
    node.anchor = anchor.source.substring(1);
    if (node.anchor === "")
      onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
  }
  if (spaceBefore)
    node.spaceBefore = true;
  if (comment) {
    node.comment = comment;
    node.range[2] = end;
  }
  return node;
}
function composeAlias({ options }, { offset, source, end }, onError) {
  const alias = new Alias(source.substring(1));
  if (alias.source === "")
    onError(offset, "BAD_ALIAS", "Alias cannot be an empty string");
  if (alias.source.endsWith(":"))
    onError(offset + source.length - 1, "BAD_ALIAS", "Alias ending in : is ambiguous", true);
  const valueEnd = offset + source.length;
  const re = resolveEnd(end, valueEnd, options.strict, onError);
  alias.range = [offset, valueEnd, re.offset];
  if (re.comment)
    alias.comment = re.comment;
  return alias;
}

// node_modules/yaml/browser/dist/compose/compose-doc.js
function composeDoc(options, directives2, { offset, start, value, end }, onError) {
  const opts = Object.assign({ _directives: directives2 }, options);
  const doc = new Document(void 0, opts);
  const ctx = {
    atKey: false,
    atRoot: true,
    directives: doc.directives,
    options: doc.options,
    schema: doc.schema
  };
  const props = resolveProps(start, {
    indicator: "doc-start",
    next: value ?? end?.[0],
    offset,
    onError,
    parentIndent: 0,
    startOnNewline: true
  });
  if (props.found) {
    doc.directives.docStart = true;
    if (value && (value.type === "block-map" || value.type === "block-seq") && !props.hasNewline)
      onError(props.end, "MISSING_CHAR", "Block collection cannot start on same line with directives-end marker");
  }
  doc.contents = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, start, null, props, onError);
  const contentEnd = doc.contents.range[2];
  const re = resolveEnd(end, contentEnd, false, onError);
  if (re.comment)
    doc.comment = re.comment;
  doc.range = [offset, contentEnd, re.offset];
  return doc;
}

// node_modules/yaml/browser/dist/compose/composer.js
function getErrorPos(src) {
  if (typeof src === "number")
    return [src, src + 1];
  if (Array.isArray(src))
    return src.length === 2 ? src : [src[0], src[1]];
  const { offset, source } = src;
  return [offset, offset + (typeof source === "string" ? source.length : 1)];
}
function parsePrelude(prelude) {
  let comment = "";
  let atComment = false;
  let afterEmptyLine = false;
  for (let i = 0; i < prelude.length; ++i) {
    const source = prelude[i];
    switch (source[0]) {
      case "#":
        comment += (comment === "" ? "" : afterEmptyLine ? "\n\n" : "\n") + (source.substring(1) || " ");
        atComment = true;
        afterEmptyLine = false;
        break;
      case "%":
        if (prelude[i + 1]?.[0] !== "#")
          i += 1;
        atComment = false;
        break;
      default:
        if (!atComment)
          afterEmptyLine = true;
        atComment = false;
    }
  }
  return { comment, afterEmptyLine };
}
var Composer = class {
  constructor(options = {}) {
    this.doc = null;
    this.atDirectives = false;
    this.prelude = [];
    this.errors = [];
    this.warnings = [];
    this.onError = (source, code, message, warning) => {
      const pos = getErrorPos(source);
      if (warning)
        this.warnings.push(new YAMLWarning(pos, code, message));
      else
        this.errors.push(new YAMLParseError(pos, code, message));
    };
    this.directives = new Directives({ version: options.version || "1.2" });
    this.options = options;
  }
  decorate(doc, afterDoc) {
    const { comment, afterEmptyLine } = parsePrelude(this.prelude);
    if (comment) {
      const dc = doc.contents;
      if (afterDoc) {
        doc.comment = doc.comment ? `${doc.comment}
${comment}` : comment;
      } else if (afterEmptyLine || doc.directives.docStart || !dc) {
        doc.commentBefore = comment;
      } else if (isCollection(dc) && !dc.flow && dc.items.length > 0) {
        let it = dc.items[0];
        if (isPair(it))
          it = it.key;
        const cb = it.commentBefore;
        it.commentBefore = cb ? `${comment}
${cb}` : comment;
      } else {
        const cb = dc.commentBefore;
        dc.commentBefore = cb ? `${comment}
${cb}` : comment;
      }
    }
    if (afterDoc) {
      for (let i = 0; i < this.errors.length; ++i)
        doc.errors.push(this.errors[i]);
      for (let i = 0; i < this.warnings.length; ++i)
        doc.warnings.push(this.warnings[i]);
    } else {
      doc.errors = this.errors;
      doc.warnings = this.warnings;
    }
    this.prelude = [];
    this.errors = [];
    this.warnings = [];
  }
  /**
   * Current stream status information.
   *
   * Mostly useful at the end of input for an empty stream.
   */
  streamInfo() {
    return {
      comment: parsePrelude(this.prelude).comment,
      directives: this.directives,
      errors: this.errors,
      warnings: this.warnings
    };
  }
  /**
   * Compose tokens into documents.
   *
   * @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
   * @param endOffset - Should be set if `forceDoc` is also set, to set the document range end and to indicate errors correctly.
   */
  *compose(tokens, forceDoc = false, endOffset = -1) {
    for (const token of tokens)
      yield* this.next(token);
    yield* this.end(forceDoc, endOffset);
  }
  /** Advance the composer by one CST token. */
  *next(token) {
    switch (token.type) {
      case "directive":
        this.directives.add(token.source, (offset, message, warning) => {
          const pos = getErrorPos(token);
          pos[0] += offset;
          this.onError(pos, "BAD_DIRECTIVE", message, warning);
        });
        this.prelude.push(token.source);
        this.atDirectives = true;
        break;
      case "document": {
        const doc = composeDoc(this.options, this.directives, token, this.onError);
        if (this.atDirectives && !doc.directives.docStart)
          this.onError(token, "MISSING_CHAR", "Missing directives-end/doc-start indicator line");
        this.decorate(doc, false);
        if (this.doc)
          yield this.doc;
        this.doc = doc;
        this.atDirectives = false;
        break;
      }
      case "byte-order-mark":
      case "space":
        break;
      case "comment":
      case "newline":
        this.prelude.push(token.source);
        break;
      case "error": {
        const msg = token.source ? `${token.message}: ${JSON.stringify(token.source)}` : token.message;
        const error = new YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg);
        if (this.atDirectives || !this.doc)
          this.errors.push(error);
        else
          this.doc.errors.push(error);
        break;
      }
      case "doc-end": {
        if (!this.doc) {
          const msg = "Unexpected doc-end without preceding document";
          this.errors.push(new YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg));
          break;
        }
        this.doc.directives.docEnd = true;
        const end = resolveEnd(token.end, token.offset + token.source.length, this.doc.options.strict, this.onError);
        this.decorate(this.doc, true);
        if (end.comment) {
          const dc = this.doc.comment;
          this.doc.comment = dc ? `${dc}
${end.comment}` : end.comment;
        }
        this.doc.range[2] = end.offset;
        break;
      }
      default:
        this.errors.push(new YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", `Unsupported token ${token.type}`));
    }
  }
  /**
   * Call at end of input to yield any remaining document.
   *
   * @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
   * @param endOffset - Should be set if `forceDoc` is also set, to set the document range end and to indicate errors correctly.
   */
  *end(forceDoc = false, endOffset = -1) {
    if (this.doc) {
      this.decorate(this.doc, true);
      yield this.doc;
      this.doc = null;
    } else if (forceDoc) {
      const opts = Object.assign({ _directives: this.directives }, this.options);
      const doc = new Document(void 0, opts);
      if (this.atDirectives)
        this.onError(endOffset, "MISSING_CHAR", "Missing directives-end indicator line");
      doc.range = [0, endOffset, endOffset];
      this.decorate(doc, false);
      yield doc;
    }
  }
};

// node_modules/yaml/browser/dist/parse/cst-visit.js
var BREAK2 = /* @__PURE__ */ Symbol("break visit");
var SKIP2 = /* @__PURE__ */ Symbol("skip children");
var REMOVE2 = /* @__PURE__ */ Symbol("remove item");
function visit2(cst, visitor) {
  if ("type" in cst && cst.type === "document")
    cst = { start: cst.start, value: cst.value };
  _visit(Object.freeze([]), cst, visitor);
}
visit2.BREAK = BREAK2;
visit2.SKIP = SKIP2;
visit2.REMOVE = REMOVE2;
visit2.itemAtPath = (cst, path6) => {
  let item = cst;
  for (const [field, index] of path6) {
    const tok = item?.[field];
    if (tok && "items" in tok) {
      item = tok.items[index];
    } else
      return void 0;
  }
  return item;
};
visit2.parentCollection = (cst, path6) => {
  const parent = visit2.itemAtPath(cst, path6.slice(0, -1));
  const field = path6[path6.length - 1][0];
  const coll = parent?.[field];
  if (coll && "items" in coll)
    return coll;
  throw new Error("Parent collection not found");
};
function _visit(path6, item, visitor) {
  let ctrl = visitor(item, path6);
  if (typeof ctrl === "symbol")
    return ctrl;
  for (const field of ["key", "value"]) {
    const token = item[field];
    if (token && "items" in token) {
      for (let i = 0; i < token.items.length; ++i) {
        const ci = _visit(Object.freeze(path6.concat([[field, i]])), token.items[i], visitor);
        if (typeof ci === "number")
          i = ci - 1;
        else if (ci === BREAK2)
          return BREAK2;
        else if (ci === REMOVE2) {
          token.items.splice(i, 1);
          i -= 1;
        }
      }
      if (typeof ctrl === "function" && field === "key")
        ctrl = ctrl(item, path6);
    }
  }
  return typeof ctrl === "function" ? ctrl(item, path6) : ctrl;
}

// node_modules/yaml/browser/dist/parse/cst.js
var BOM = "\uFEFF";
var DOCUMENT = "";
var FLOW_END = "";
var SCALAR2 = "";
function tokenType(source) {
  switch (source) {
    case BOM:
      return "byte-order-mark";
    case DOCUMENT:
      return "doc-mode";
    case FLOW_END:
      return "flow-error-end";
    case SCALAR2:
      return "scalar";
    case "---":
      return "doc-start";
    case "...":
      return "doc-end";
    case "":
    case "\n":
    case "\r\n":
      return "newline";
    case "-":
      return "seq-item-ind";
    case "?":
      return "explicit-key-ind";
    case ":":
      return "map-value-ind";
    case "{":
      return "flow-map-start";
    case "}":
      return "flow-map-end";
    case "[":
      return "flow-seq-start";
    case "]":
      return "flow-seq-end";
    case ",":
      return "comma";
  }
  switch (source[0]) {
    case " ":
    case "	":
      return "space";
    case "#":
      return "comment";
    case "%":
      return "directive-line";
    case "*":
      return "alias";
    case "&":
      return "anchor";
    case "!":
      return "tag";
    case "'":
      return "single-quoted-scalar";
    case '"':
      return "double-quoted-scalar";
    case "|":
    case ">":
      return "block-scalar-header";
  }
  return null;
}

// node_modules/yaml/browser/dist/parse/lexer.js
function isEmpty(ch) {
  switch (ch) {
    case void 0:
    case " ":
    case "\n":
    case "\r":
    case "	":
      return true;
    default:
      return false;
  }
}
var hexDigits = new Set("0123456789ABCDEFabcdef");
var tagChars = new Set("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-#;/?:@&=+$_.!~*'()");
var flowIndicatorChars = new Set(",[]{}");
var invalidAnchorChars = new Set(" ,[]{}\n\r	");
var isNotAnchorChar = (ch) => !ch || invalidAnchorChars.has(ch);
var Lexer = class {
  constructor() {
    this.atEnd = false;
    this.blockScalarIndent = -1;
    this.blockScalarKeep = false;
    this.buffer = "";
    this.flowKey = false;
    this.flowLevel = 0;
    this.indentNext = 0;
    this.indentValue = 0;
    this.lineEndPos = null;
    this.next = null;
    this.pos = 0;
  }
  /**
   * Generate YAML tokens from the `source` string. If `incomplete`,
   * a part of the last line may be left as a buffer for the next call.
   *
   * @returns A generator of lexical tokens
   */
  *lex(source, incomplete2 = false) {
    if (source) {
      if (typeof source !== "string")
        throw TypeError("source is not a string");
      this.buffer = this.buffer ? this.buffer + source : source;
      this.lineEndPos = null;
    }
    this.atEnd = !incomplete2;
    let next = this.next ?? "stream";
    while (next && (incomplete2 || this.hasChars(1)))
      next = yield* this.parseNext(next);
  }
  atLineEnd() {
    let i = this.pos;
    let ch = this.buffer[i];
    while (ch === " " || ch === "	")
      ch = this.buffer[++i];
    if (!ch || ch === "#" || ch === "\n")
      return true;
    if (ch === "\r")
      return this.buffer[i + 1] === "\n";
    return false;
  }
  charAt(n) {
    return this.buffer[this.pos + n];
  }
  continueScalar(offset) {
    let ch = this.buffer[offset];
    if (this.indentNext > 0) {
      let indent = 0;
      while (ch === " ")
        ch = this.buffer[++indent + offset];
      if (ch === "\r") {
        const next = this.buffer[indent + offset + 1];
        if (next === "\n" || !next && !this.atEnd)
          return offset + indent + 1;
      }
      return ch === "\n" || indent >= this.indentNext || !ch && !this.atEnd ? offset + indent : -1;
    }
    if (ch === "-" || ch === ".") {
      const dt = this.buffer.substr(offset, 3);
      if ((dt === "---" || dt === "...") && isEmpty(this.buffer[offset + 3]))
        return -1;
    }
    return offset;
  }
  getLine() {
    let end = this.lineEndPos;
    if (typeof end !== "number" || end !== -1 && end < this.pos) {
      end = this.buffer.indexOf("\n", this.pos);
      this.lineEndPos = end;
    }
    if (end === -1)
      return this.atEnd ? this.buffer.substring(this.pos) : null;
    if (this.buffer[end - 1] === "\r")
      end -= 1;
    return this.buffer.substring(this.pos, end);
  }
  hasChars(n) {
    return this.pos + n <= this.buffer.length;
  }
  setNext(state) {
    this.buffer = this.buffer.substring(this.pos);
    this.pos = 0;
    this.lineEndPos = null;
    this.next = state;
    return null;
  }
  peek(n) {
    return this.buffer.substr(this.pos, n);
  }
  *parseNext(next) {
    switch (next) {
      case "stream":
        return yield* this.parseStream();
      case "line-start":
        return yield* this.parseLineStart();
      case "block-start":
        return yield* this.parseBlockStart();
      case "doc":
        return yield* this.parseDocument();
      case "flow":
        return yield* this.parseFlowCollection();
      case "quoted-scalar":
        return yield* this.parseQuotedScalar();
      case "block-scalar":
        return yield* this.parseBlockScalar();
      case "plain-scalar":
        return yield* this.parsePlainScalar();
    }
  }
  *parseStream() {
    let line = this.getLine();
    if (line === null)
      return this.setNext("stream");
    if (line[0] === BOM) {
      yield* this.pushCount(1);
      line = line.substring(1);
    }
    if (line[0] === "%") {
      let dirEnd = line.length;
      let cs = line.indexOf("#");
      while (cs !== -1) {
        const ch = line[cs - 1];
        if (ch === " " || ch === "	") {
          dirEnd = cs - 1;
          break;
        } else {
          cs = line.indexOf("#", cs + 1);
        }
      }
      while (true) {
        const ch = line[dirEnd - 1];
        if (ch === " " || ch === "	")
          dirEnd -= 1;
        else
          break;
      }
      const n = (yield* this.pushCount(dirEnd)) + (yield* this.pushSpaces(true));
      yield* this.pushCount(line.length - n);
      this.pushNewline();
      return "stream";
    }
    if (this.atLineEnd()) {
      const sp = yield* this.pushSpaces(true);
      yield* this.pushCount(line.length - sp);
      yield* this.pushNewline();
      return "stream";
    }
    yield DOCUMENT;
    return yield* this.parseLineStart();
  }
  *parseLineStart() {
    const ch = this.charAt(0);
    if (!ch && !this.atEnd)
      return this.setNext("line-start");
    if (ch === "-" || ch === ".") {
      if (!this.atEnd && !this.hasChars(4))
        return this.setNext("line-start");
      const s = this.peek(3);
      if ((s === "---" || s === "...") && isEmpty(this.charAt(3))) {
        yield* this.pushCount(3);
        this.indentValue = 0;
        this.indentNext = 0;
        return s === "---" ? "doc" : "stream";
      }
    }
    this.indentValue = yield* this.pushSpaces(false);
    if (this.indentNext > this.indentValue && !isEmpty(this.charAt(1)))
      this.indentNext = this.indentValue;
    return yield* this.parseBlockStart();
  }
  *parseBlockStart() {
    const [ch0, ch1] = this.peek(2);
    if (!ch1 && !this.atEnd)
      return this.setNext("block-start");
    if ((ch0 === "-" || ch0 === "?" || ch0 === ":") && isEmpty(ch1)) {
      const n = (yield* this.pushCount(1)) + (yield* this.pushSpaces(true));
      this.indentNext = this.indentValue + 1;
      this.indentValue += n;
      return "block-start";
    }
    return "doc";
  }
  *parseDocument() {
    yield* this.pushSpaces(true);
    const line = this.getLine();
    if (line === null)
      return this.setNext("doc");
    let n = yield* this.pushIndicators();
    switch (line[n]) {
      case "#":
        yield* this.pushCount(line.length - n);
      // fallthrough
      case void 0:
        yield* this.pushNewline();
        return yield* this.parseLineStart();
      case "{":
      case "[":
        yield* this.pushCount(1);
        this.flowKey = false;
        this.flowLevel = 1;
        return "flow";
      case "}":
      case "]":
        yield* this.pushCount(1);
        return "doc";
      case "*":
        yield* this.pushUntil(isNotAnchorChar);
        return "doc";
      case '"':
      case "'":
        return yield* this.parseQuotedScalar();
      case "|":
      case ">":
        n += yield* this.parseBlockScalarHeader();
        n += yield* this.pushSpaces(true);
        yield* this.pushCount(line.length - n);
        yield* this.pushNewline();
        return yield* this.parseBlockScalar();
      default:
        return yield* this.parsePlainScalar();
    }
  }
  *parseFlowCollection() {
    let nl, sp;
    let indent = -1;
    do {
      nl = yield* this.pushNewline();
      if (nl > 0) {
        sp = yield* this.pushSpaces(false);
        this.indentValue = indent = sp;
      } else {
        sp = 0;
      }
      sp += yield* this.pushSpaces(true);
    } while (nl + sp > 0);
    const line = this.getLine();
    if (line === null)
      return this.setNext("flow");
    if (indent !== -1 && indent < this.indentNext && line[0] !== "#" || indent === 0 && (line.startsWith("---") || line.startsWith("...")) && isEmpty(line[3])) {
      const atFlowEndMarker = indent === this.indentNext - 1 && this.flowLevel === 1 && (line[0] === "]" || line[0] === "}");
      if (!atFlowEndMarker) {
        this.flowLevel = 0;
        yield FLOW_END;
        return yield* this.parseLineStart();
      }
    }
    let n = 0;
    while (line[n] === ",") {
      n += yield* this.pushCount(1);
      n += yield* this.pushSpaces(true);
      this.flowKey = false;
    }
    n += yield* this.pushIndicators();
    switch (line[n]) {
      case void 0:
        return "flow";
      case "#":
        yield* this.pushCount(line.length - n);
        return "flow";
      case "{":
      case "[":
        yield* this.pushCount(1);
        this.flowKey = false;
        this.flowLevel += 1;
        return "flow";
      case "}":
      case "]":
        yield* this.pushCount(1);
        this.flowKey = true;
        this.flowLevel -= 1;
        return this.flowLevel ? "flow" : "doc";
      case "*":
        yield* this.pushUntil(isNotAnchorChar);
        return "flow";
      case '"':
      case "'":
        this.flowKey = true;
        return yield* this.parseQuotedScalar();
      case ":": {
        const next = this.charAt(1);
        if (this.flowKey || isEmpty(next) || next === ",") {
          this.flowKey = false;
          yield* this.pushCount(1);
          yield* this.pushSpaces(true);
          return "flow";
        }
      }
      // fallthrough
      default:
        this.flowKey = false;
        return yield* this.parsePlainScalar();
    }
  }
  *parseQuotedScalar() {
    const quote = this.charAt(0);
    let end = this.buffer.indexOf(quote, this.pos + 1);
    if (quote === "'") {
      while (end !== -1 && this.buffer[end + 1] === "'")
        end = this.buffer.indexOf("'", end + 2);
    } else {
      while (end !== -1) {
        let n = 0;
        while (this.buffer[end - 1 - n] === "\\")
          n += 1;
        if (n % 2 === 0)
          break;
        end = this.buffer.indexOf('"', end + 1);
      }
    }
    const qb = this.buffer.substring(0, end);
    let nl = qb.indexOf("\n", this.pos);
    if (nl !== -1) {
      while (nl !== -1) {
        const cs = this.continueScalar(nl + 1);
        if (cs === -1)
          break;
        nl = qb.indexOf("\n", cs);
      }
      if (nl !== -1) {
        end = nl - (qb[nl - 1] === "\r" ? 2 : 1);
      }
    }
    if (end === -1) {
      if (!this.atEnd)
        return this.setNext("quoted-scalar");
      end = this.buffer.length;
    }
    yield* this.pushToIndex(end + 1, false);
    return this.flowLevel ? "flow" : "doc";
  }
  *parseBlockScalarHeader() {
    this.blockScalarIndent = -1;
    this.blockScalarKeep = false;
    let i = this.pos;
    while (true) {
      const ch = this.buffer[++i];
      if (ch === "+")
        this.blockScalarKeep = true;
      else if (ch > "0" && ch <= "9")
        this.blockScalarIndent = Number(ch) - 1;
      else if (ch !== "-")
        break;
    }
    return yield* this.pushUntil((ch) => isEmpty(ch) || ch === "#");
  }
  *parseBlockScalar() {
    let nl = this.pos - 1;
    let indent = 0;
    let ch;
    loop: for (let i2 = this.pos; ch = this.buffer[i2]; ++i2) {
      switch (ch) {
        case " ":
          indent += 1;
          break;
        case "\n":
          nl = i2;
          indent = 0;
          break;
        case "\r": {
          const next = this.buffer[i2 + 1];
          if (!next && !this.atEnd)
            return this.setNext("block-scalar");
          if (next === "\n")
            break;
        }
        // fallthrough
        default:
          break loop;
      }
    }
    if (!ch && !this.atEnd)
      return this.setNext("block-scalar");
    if (indent >= this.indentNext) {
      if (this.blockScalarIndent === -1)
        this.indentNext = indent;
      else {
        this.indentNext = this.blockScalarIndent + (this.indentNext === 0 ? 1 : this.indentNext);
      }
      do {
        const cs = this.continueScalar(nl + 1);
        if (cs === -1)
          break;
        nl = this.buffer.indexOf("\n", cs);
      } while (nl !== -1);
      if (nl === -1) {
        if (!this.atEnd)
          return this.setNext("block-scalar");
        nl = this.buffer.length;
      }
    }
    let i = nl + 1;
    ch = this.buffer[i];
    while (ch === " ")
      ch = this.buffer[++i];
    if (ch === "	") {
      while (ch === "	" || ch === " " || ch === "\r" || ch === "\n")
        ch = this.buffer[++i];
      nl = i - 1;
    } else if (!this.blockScalarKeep) {
      do {
        let i2 = nl - 1;
        let ch2 = this.buffer[i2];
        if (ch2 === "\r")
          ch2 = this.buffer[--i2];
        const lastChar = i2;
        while (ch2 === " ")
          ch2 = this.buffer[--i2];
        if (ch2 === "\n" && i2 >= this.pos && i2 + 1 + indent > lastChar)
          nl = i2;
        else
          break;
      } while (true);
    }
    yield SCALAR2;
    yield* this.pushToIndex(nl + 1, true);
    return yield* this.parseLineStart();
  }
  *parsePlainScalar() {
    const inFlow = this.flowLevel > 0;
    let end = this.pos - 1;
    let i = this.pos - 1;
    let ch;
    while (ch = this.buffer[++i]) {
      if (ch === ":") {
        const next = this.buffer[i + 1];
        if (isEmpty(next) || inFlow && flowIndicatorChars.has(next))
          break;
        end = i;
      } else if (isEmpty(ch)) {
        let next = this.buffer[i + 1];
        if (ch === "\r") {
          if (next === "\n") {
            i += 1;
            ch = "\n";
            next = this.buffer[i + 1];
          } else
            end = i;
        }
        if (next === "#" || inFlow && flowIndicatorChars.has(next))
          break;
        if (ch === "\n") {
          const cs = this.continueScalar(i + 1);
          if (cs === -1)
            break;
          i = Math.max(i, cs - 2);
        }
      } else {
        if (inFlow && flowIndicatorChars.has(ch))
          break;
        end = i;
      }
    }
    if (!ch && !this.atEnd)
      return this.setNext("plain-scalar");
    yield SCALAR2;
    yield* this.pushToIndex(end + 1, true);
    return inFlow ? "flow" : "doc";
  }
  *pushCount(n) {
    if (n > 0) {
      yield this.buffer.substr(this.pos, n);
      this.pos += n;
      return n;
    }
    return 0;
  }
  *pushToIndex(i, allowEmpty) {
    const s = this.buffer.slice(this.pos, i);
    if (s) {
      yield s;
      this.pos += s.length;
      return s.length;
    } else if (allowEmpty)
      yield "";
    return 0;
  }
  *pushIndicators() {
    let n = 0;
    loop: while (true) {
      switch (this.charAt(0)) {
        case "!":
          n += yield* this.pushTag();
          n += yield* this.pushSpaces(true);
          continue loop;
        case "&":
          n += yield* this.pushUntil(isNotAnchorChar);
          n += yield* this.pushSpaces(true);
          continue loop;
        case "-":
        // this is an error
        case "?":
        // this is an error outside flow collections
        case ":": {
          const inFlow = this.flowLevel > 0;
          const ch1 = this.charAt(1);
          if (isEmpty(ch1) || inFlow && flowIndicatorChars.has(ch1)) {
            if (!inFlow)
              this.indentNext = this.indentValue + 1;
            else if (this.flowKey)
              this.flowKey = false;
            n += yield* this.pushCount(1);
            n += yield* this.pushSpaces(true);
            continue loop;
          }
        }
      }
      break loop;
    }
    return n;
  }
  *pushTag() {
    if (this.charAt(1) === "<") {
      let i = this.pos + 2;
      let ch = this.buffer[i];
      while (!isEmpty(ch) && ch !== ">")
        ch = this.buffer[++i];
      return yield* this.pushToIndex(ch === ">" ? i + 1 : i, false);
    } else {
      let i = this.pos + 1;
      let ch = this.buffer[i];
      while (ch) {
        if (tagChars.has(ch))
          ch = this.buffer[++i];
        else if (ch === "%" && hexDigits.has(this.buffer[i + 1]) && hexDigits.has(this.buffer[i + 2])) {
          ch = this.buffer[i += 3];
        } else
          break;
      }
      return yield* this.pushToIndex(i, false);
    }
  }
  *pushNewline() {
    const ch = this.buffer[this.pos];
    if (ch === "\n")
      return yield* this.pushCount(1);
    else if (ch === "\r" && this.charAt(1) === "\n")
      return yield* this.pushCount(2);
    else
      return 0;
  }
  *pushSpaces(allowTabs) {
    let i = this.pos - 1;
    let ch;
    do {
      ch = this.buffer[++i];
    } while (ch === " " || allowTabs && ch === "	");
    const n = i - this.pos;
    if (n > 0) {
      yield this.buffer.substr(this.pos, n);
      this.pos = i;
    }
    return n;
  }
  *pushUntil(test) {
    let i = this.pos;
    let ch = this.buffer[i];
    while (!test(ch))
      ch = this.buffer[++i];
    return yield* this.pushToIndex(i, false);
  }
};

// node_modules/yaml/browser/dist/parse/line-counter.js
var LineCounter = class {
  constructor() {
    this.lineStarts = [];
    this.addNewLine = (offset) => this.lineStarts.push(offset);
    this.linePos = (offset) => {
      let low = 0;
      let high = this.lineStarts.length;
      while (low < high) {
        const mid = low + high >> 1;
        if (this.lineStarts[mid] < offset)
          low = mid + 1;
        else
          high = mid;
      }
      if (this.lineStarts[low] === offset)
        return { line: low + 1, col: 1 };
      if (low === 0)
        return { line: 0, col: offset };
      const start = this.lineStarts[low - 1];
      return { line: low, col: offset - start + 1 };
    };
  }
};

// node_modules/yaml/browser/dist/parse/parser.js
function includesToken(list, type) {
  for (let i = 0; i < list.length; ++i)
    if (list[i].type === type)
      return true;
  return false;
}
function findNonEmptyIndex(list) {
  for (let i = 0; i < list.length; ++i) {
    switch (list[i].type) {
      case "space":
      case "comment":
      case "newline":
        break;
      default:
        return i;
    }
  }
  return -1;
}
function isFlowToken(token) {
  switch (token?.type) {
    case "alias":
    case "scalar":
    case "single-quoted-scalar":
    case "double-quoted-scalar":
    case "flow-collection":
      return true;
    default:
      return false;
  }
}
function getPrevProps(parent) {
  switch (parent.type) {
    case "document":
      return parent.start;
    case "block-map": {
      const it = parent.items[parent.items.length - 1];
      return it.sep ?? it.start;
    }
    case "block-seq":
      return parent.items[parent.items.length - 1].start;
    /* istanbul ignore next should not happen */
    default:
      return [];
  }
}
function getFirstKeyStartProps(prev) {
  if (prev.length === 0)
    return [];
  let i = prev.length;
  loop: while (--i >= 0) {
    switch (prev[i].type) {
      case "doc-start":
      case "explicit-key-ind":
      case "map-value-ind":
      case "seq-item-ind":
      case "newline":
        break loop;
    }
  }
  while (prev[++i]?.type === "space") {
  }
  return prev.splice(i, prev.length);
}
function arrayPushArray(target, source) {
  if (source.length < 1e5)
    Array.prototype.push.apply(target, source);
  else
    for (let i = 0; i < source.length; ++i)
      target.push(source[i]);
}
function fixFlowSeqItems(fc) {
  if (fc.start.type === "flow-seq-start") {
    for (const it of fc.items) {
      if (it.sep && !it.value && !includesToken(it.start, "explicit-key-ind") && !includesToken(it.sep, "map-value-ind")) {
        if (it.key)
          it.value = it.key;
        delete it.key;
        if (isFlowToken(it.value)) {
          if (it.value.end)
            arrayPushArray(it.value.end, it.sep);
          else
            it.value.end = it.sep;
        } else
          arrayPushArray(it.start, it.sep);
        delete it.sep;
      }
    }
  }
}
var Parser = class {
  /**
   * @param onNewLine - If defined, called separately with the start position of
   *   each new line (in `parse()`, including the start of input).
   */
  constructor(onNewLine) {
    this.atNewLine = true;
    this.atScalar = false;
    this.indent = 0;
    this.offset = 0;
    this.onKeyLine = false;
    this.stack = [];
    this.source = "";
    this.type = "";
    this.lexer = new Lexer();
    this.onNewLine = onNewLine;
  }
  /**
   * Parse `source` as a YAML stream.
   * If `incomplete`, a part of the last line may be left as a buffer for the next call.
   *
   * Errors are not thrown, but yielded as `{ type: 'error', message }` tokens.
   *
   * @returns A generator of tokens representing each directive, document, and other structure.
   */
  *parse(source, incomplete2 = false) {
    if (this.onNewLine && this.offset === 0)
      this.onNewLine(0);
    for (const lexeme of this.lexer.lex(source, incomplete2))
      yield* this.next(lexeme);
    if (!incomplete2)
      yield* this.end();
  }
  /**
   * Advance the parser by the `source` of one lexical token.
   */
  *next(source) {
    this.source = source;
    if (this.atScalar) {
      this.atScalar = false;
      yield* this.step();
      this.offset += source.length;
      return;
    }
    const type = tokenType(source);
    if (!type) {
      const message = `Not a YAML token: ${source}`;
      yield* this.pop({ type: "error", offset: this.offset, message, source });
      this.offset += source.length;
    } else if (type === "scalar") {
      this.atNewLine = false;
      this.atScalar = true;
      this.type = "scalar";
    } else {
      this.type = type;
      yield* this.step();
      switch (type) {
        case "newline":
          this.atNewLine = true;
          this.indent = 0;
          if (this.onNewLine)
            this.onNewLine(this.offset + source.length);
          break;
        case "space":
          if (this.atNewLine && source[0] === " ")
            this.indent += source.length;
          break;
        case "explicit-key-ind":
        case "map-value-ind":
        case "seq-item-ind":
          if (this.atNewLine)
            this.indent += source.length;
          break;
        case "doc-mode":
        case "flow-error-end":
          return;
        default:
          this.atNewLine = false;
      }
      this.offset += source.length;
    }
  }
  /** Call at end of input to push out any remaining constructions */
  *end() {
    while (this.stack.length > 0)
      yield* this.pop();
  }
  get sourceToken() {
    const st = {
      type: this.type,
      offset: this.offset,
      indent: this.indent,
      source: this.source
    };
    return st;
  }
  *step() {
    const top = this.peek(1);
    if (this.type === "doc-end" && top?.type !== "doc-end") {
      while (this.stack.length > 0)
        yield* this.pop();
      this.stack.push({
        type: "doc-end",
        offset: this.offset,
        source: this.source
      });
      return;
    }
    if (!top)
      return yield* this.stream();
    switch (top.type) {
      case "document":
        return yield* this.document(top);
      case "alias":
      case "scalar":
      case "single-quoted-scalar":
      case "double-quoted-scalar":
        return yield* this.scalar(top);
      case "block-scalar":
        return yield* this.blockScalar(top);
      case "block-map":
        return yield* this.blockMap(top);
      case "block-seq":
        return yield* this.blockSequence(top);
      case "flow-collection":
        return yield* this.flowCollection(top);
      case "doc-end":
        return yield* this.documentEnd(top);
    }
    yield* this.pop();
  }
  peek(n) {
    return this.stack[this.stack.length - n];
  }
  *pop(error) {
    const token = error ?? this.stack.pop();
    if (!token) {
      const message = "Tried to pop an empty stack";
      yield { type: "error", offset: this.offset, source: "", message };
    } else if (this.stack.length === 0) {
      yield token;
    } else {
      const top = this.peek(1);
      if (token.type === "block-scalar") {
        token.indent = "indent" in top ? top.indent : 0;
      } else if (token.type === "flow-collection" && top.type === "document") {
        token.indent = 0;
      }
      if (token.type === "flow-collection")
        fixFlowSeqItems(token);
      switch (top.type) {
        case "document":
          top.value = token;
          break;
        case "block-scalar":
          top.props.push(token);
          break;
        case "block-map": {
          const it = top.items[top.items.length - 1];
          if (it.value) {
            top.items.push({ start: [], key: token, sep: [] });
            this.onKeyLine = true;
            return;
          } else if (it.sep) {
            it.value = token;
          } else {
            Object.assign(it, { key: token, sep: [] });
            this.onKeyLine = !it.explicitKey;
            return;
          }
          break;
        }
        case "block-seq": {
          const it = top.items[top.items.length - 1];
          if (it.value)
            top.items.push({ start: [], value: token });
          else
            it.value = token;
          break;
        }
        case "flow-collection": {
          const it = top.items[top.items.length - 1];
          if (!it || it.value)
            top.items.push({ start: [], key: token, sep: [] });
          else if (it.sep)
            it.value = token;
          else
            Object.assign(it, { key: token, sep: [] });
          return;
        }
        /* istanbul ignore next should not happen */
        default:
          yield* this.pop();
          yield* this.pop(token);
      }
      if ((top.type === "document" || top.type === "block-map" || top.type === "block-seq") && (token.type === "block-map" || token.type === "block-seq")) {
        const last = token.items[token.items.length - 1];
        if (last && !last.sep && !last.value && last.start.length > 0 && findNonEmptyIndex(last.start) === -1 && (token.indent === 0 || last.start.every((st) => st.type !== "comment" || st.indent < token.indent))) {
          if (top.type === "document")
            top.end = last.start;
          else
            top.items.push({ start: last.start });
          token.items.splice(-1, 1);
        }
      }
    }
  }
  *stream() {
    switch (this.type) {
      case "directive-line":
        yield { type: "directive", offset: this.offset, source: this.source };
        return;
      case "byte-order-mark":
      case "space":
      case "comment":
      case "newline":
        yield this.sourceToken;
        return;
      case "doc-mode":
      case "doc-start": {
        const doc = {
          type: "document",
          offset: this.offset,
          start: []
        };
        if (this.type === "doc-start")
          doc.start.push(this.sourceToken);
        this.stack.push(doc);
        return;
      }
    }
    yield {
      type: "error",
      offset: this.offset,
      message: `Unexpected ${this.type} token in YAML stream`,
      source: this.source
    };
  }
  *document(doc) {
    if (doc.value)
      return yield* this.lineEnd(doc);
    switch (this.type) {
      case "doc-start": {
        if (findNonEmptyIndex(doc.start) !== -1) {
          yield* this.pop();
          yield* this.step();
        } else
          doc.start.push(this.sourceToken);
        return;
      }
      case "anchor":
      case "tag":
      case "space":
      case "comment":
      case "newline":
        doc.start.push(this.sourceToken);
        return;
    }
    const bv = this.startBlockValue(doc);
    if (bv)
      this.stack.push(bv);
    else {
      yield {
        type: "error",
        offset: this.offset,
        message: `Unexpected ${this.type} token in YAML document`,
        source: this.source
      };
    }
  }
  *scalar(scalar) {
    if (this.type === "map-value-ind") {
      const prev = getPrevProps(this.peek(2));
      const start = getFirstKeyStartProps(prev);
      let sep;
      if (scalar.end) {
        sep = scalar.end;
        sep.push(this.sourceToken);
        delete scalar.end;
      } else
        sep = [this.sourceToken];
      const map2 = {
        type: "block-map",
        offset: scalar.offset,
        indent: scalar.indent,
        items: [{ start, key: scalar, sep }]
      };
      this.onKeyLine = true;
      this.stack[this.stack.length - 1] = map2;
    } else
      yield* this.lineEnd(scalar);
  }
  *blockScalar(scalar) {
    switch (this.type) {
      case "space":
      case "comment":
      case "newline":
        scalar.props.push(this.sourceToken);
        return;
      case "scalar":
        scalar.source = this.source;
        this.atNewLine = true;
        this.indent = 0;
        if (this.onNewLine) {
          let nl = this.source.indexOf("\n") + 1;
          while (nl !== 0) {
            this.onNewLine(this.offset + nl);
            nl = this.source.indexOf("\n", nl) + 1;
          }
        }
        yield* this.pop();
        break;
      /* istanbul ignore next should not happen */
      default:
        yield* this.pop();
        yield* this.step();
    }
  }
  *blockMap(map2) {
    const it = map2.items[map2.items.length - 1];
    switch (this.type) {
      case "newline":
        this.onKeyLine = false;
        if (it.value) {
          const end = "end" in it.value ? it.value.end : void 0;
          const last = Array.isArray(end) ? end[end.length - 1] : void 0;
          if (last?.type === "comment")
            end?.push(this.sourceToken);
          else
            map2.items.push({ start: [this.sourceToken] });
        } else if (it.sep) {
          it.sep.push(this.sourceToken);
        } else {
          it.start.push(this.sourceToken);
        }
        return;
      case "space":
      case "comment":
        if (it.value) {
          map2.items.push({ start: [this.sourceToken] });
        } else if (it.sep) {
          it.sep.push(this.sourceToken);
        } else {
          if (this.atIndentedComment(it.start, map2.indent)) {
            const prev = map2.items[map2.items.length - 2];
            const end = prev?.value?.end;
            if (Array.isArray(end)) {
              arrayPushArray(end, it.start);
              end.push(this.sourceToken);
              map2.items.pop();
              return;
            }
          }
          it.start.push(this.sourceToken);
        }
        return;
    }
    if (this.indent >= map2.indent) {
      const atMapIndent = !this.onKeyLine && this.indent === map2.indent;
      const atNextItem = atMapIndent && (it.sep || it.explicitKey) && this.type !== "seq-item-ind";
      let start = [];
      if (atNextItem && it.sep && !it.value) {
        const nl = [];
        for (let i = 0; i < it.sep.length; ++i) {
          const st = it.sep[i];
          switch (st.type) {
            case "newline":
              nl.push(i);
              break;
            case "space":
              break;
            case "comment":
              if (st.indent > map2.indent)
                nl.length = 0;
              break;
            default:
              nl.length = 0;
          }
        }
        if (nl.length >= 2)
          start = it.sep.splice(nl[1]);
      }
      switch (this.type) {
        case "anchor":
        case "tag":
          if (atNextItem || it.value) {
            start.push(this.sourceToken);
            map2.items.push({ start });
            this.onKeyLine = true;
          } else if (it.sep) {
            it.sep.push(this.sourceToken);
          } else {
            it.start.push(this.sourceToken);
          }
          return;
        case "explicit-key-ind":
          if (!it.sep && !it.explicitKey) {
            it.start.push(this.sourceToken);
            it.explicitKey = true;
          } else if (atNextItem || it.value) {
            start.push(this.sourceToken);
            map2.items.push({ start, explicitKey: true });
          } else {
            this.stack.push({
              type: "block-map",
              offset: this.offset,
              indent: this.indent,
              items: [{ start: [this.sourceToken], explicitKey: true }]
            });
          }
          this.onKeyLine = true;
          return;
        case "map-value-ind":
          if (it.explicitKey) {
            if (!it.sep) {
              if (includesToken(it.start, "newline")) {
                Object.assign(it, { key: null, sep: [this.sourceToken] });
              } else {
                const start2 = getFirstKeyStartProps(it.start);
                this.stack.push({
                  type: "block-map",
                  offset: this.offset,
                  indent: this.indent,
                  items: [{ start: start2, key: null, sep: [this.sourceToken] }]
                });
              }
            } else if (it.value) {
              map2.items.push({ start: [], key: null, sep: [this.sourceToken] });
            } else if (includesToken(it.sep, "map-value-ind")) {
              this.stack.push({
                type: "block-map",
                offset: this.offset,
                indent: this.indent,
                items: [{ start, key: null, sep: [this.sourceToken] }]
              });
            } else if (isFlowToken(it.key) && !includesToken(it.sep, "newline")) {
              const start2 = getFirstKeyStartProps(it.start);
              const key = it.key;
              const sep = it.sep;
              sep.push(this.sourceToken);
              delete it.key;
              delete it.sep;
              this.stack.push({
                type: "block-map",
                offset: this.offset,
                indent: this.indent,
                items: [{ start: start2, key, sep }]
              });
            } else if (start.length > 0) {
              it.sep = it.sep.concat(start, this.sourceToken);
            } else {
              it.sep.push(this.sourceToken);
            }
          } else {
            if (!it.sep) {
              Object.assign(it, { key: null, sep: [this.sourceToken] });
            } else if (it.value || atNextItem) {
              map2.items.push({ start, key: null, sep: [this.sourceToken] });
            } else if (includesToken(it.sep, "map-value-ind")) {
              this.stack.push({
                type: "block-map",
                offset: this.offset,
                indent: this.indent,
                items: [{ start: [], key: null, sep: [this.sourceToken] }]
              });
            } else {
              it.sep.push(this.sourceToken);
            }
          }
          this.onKeyLine = true;
          return;
        case "alias":
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar": {
          const fs3 = this.flowScalar(this.type);
          if (atNextItem || it.value) {
            map2.items.push({ start, key: fs3, sep: [] });
            this.onKeyLine = true;
          } else if (it.sep) {
            this.stack.push(fs3);
          } else {
            Object.assign(it, { key: fs3, sep: [] });
            this.onKeyLine = true;
          }
          return;
        }
        default: {
          const bv = this.startBlockValue(map2);
          if (bv) {
            if (bv.type === "block-seq") {
              if (!it.explicitKey && it.sep && !includesToken(it.sep, "newline")) {
                yield* this.pop({
                  type: "error",
                  offset: this.offset,
                  message: "Unexpected block-seq-ind on same line with key",
                  source: this.source
                });
                return;
              }
            } else if (atMapIndent) {
              map2.items.push({ start });
            }
            this.stack.push(bv);
            return;
          }
        }
      }
    }
    yield* this.pop();
    yield* this.step();
  }
  *blockSequence(seq2) {
    const it = seq2.items[seq2.items.length - 1];
    switch (this.type) {
      case "newline":
        if (it.value) {
          const end = "end" in it.value ? it.value.end : void 0;
          const last = Array.isArray(end) ? end[end.length - 1] : void 0;
          if (last?.type === "comment")
            end?.push(this.sourceToken);
          else
            seq2.items.push({ start: [this.sourceToken] });
        } else
          it.start.push(this.sourceToken);
        return;
      case "space":
      case "comment":
        if (it.value)
          seq2.items.push({ start: [this.sourceToken] });
        else {
          if (this.atIndentedComment(it.start, seq2.indent)) {
            const prev = seq2.items[seq2.items.length - 2];
            const end = prev?.value?.end;
            if (Array.isArray(end)) {
              arrayPushArray(end, it.start);
              end.push(this.sourceToken);
              seq2.items.pop();
              return;
            }
          }
          it.start.push(this.sourceToken);
        }
        return;
      case "anchor":
      case "tag":
        if (it.value || this.indent <= seq2.indent)
          break;
        it.start.push(this.sourceToken);
        return;
      case "seq-item-ind":
        if (this.indent !== seq2.indent)
          break;
        if (it.value || includesToken(it.start, "seq-item-ind"))
          seq2.items.push({ start: [this.sourceToken] });
        else
          it.start.push(this.sourceToken);
        return;
    }
    if (this.indent > seq2.indent) {
      const bv = this.startBlockValue(seq2);
      if (bv) {
        this.stack.push(bv);
        return;
      }
    }
    yield* this.pop();
    yield* this.step();
  }
  *flowCollection(fc) {
    const it = fc.items[fc.items.length - 1];
    if (this.type === "flow-error-end") {
      let top;
      do {
        yield* this.pop();
        top = this.peek(1);
      } while (top?.type === "flow-collection");
    } else if (fc.end.length === 0) {
      switch (this.type) {
        case "comma":
        case "explicit-key-ind":
          if (!it || it.sep)
            fc.items.push({ start: [this.sourceToken] });
          else
            it.start.push(this.sourceToken);
          return;
        case "map-value-ind":
          if (!it || it.value)
            fc.items.push({ start: [], key: null, sep: [this.sourceToken] });
          else if (it.sep)
            it.sep.push(this.sourceToken);
          else
            Object.assign(it, { key: null, sep: [this.sourceToken] });
          return;
        case "space":
        case "comment":
        case "newline":
        case "anchor":
        case "tag":
          if (!it || it.value)
            fc.items.push({ start: [this.sourceToken] });
          else if (it.sep)
            it.sep.push(this.sourceToken);
          else
            it.start.push(this.sourceToken);
          return;
        case "alias":
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar": {
          const fs3 = this.flowScalar(this.type);
          if (!it || it.value)
            fc.items.push({ start: [], key: fs3, sep: [] });
          else if (it.sep)
            this.stack.push(fs3);
          else
            Object.assign(it, { key: fs3, sep: [] });
          return;
        }
        case "flow-map-end":
        case "flow-seq-end":
          fc.end.push(this.sourceToken);
          return;
      }
      const bv = this.startBlockValue(fc);
      if (bv)
        this.stack.push(bv);
      else {
        yield* this.pop();
        yield* this.step();
      }
    } else {
      const parent = this.peek(2);
      if (parent.type === "block-map" && (this.type === "map-value-ind" && parent.indent === fc.indent || this.type === "newline" && !parent.items[parent.items.length - 1].sep)) {
        yield* this.pop();
        yield* this.step();
      } else if (this.type === "map-value-ind" && parent.type !== "flow-collection") {
        const prev = getPrevProps(parent);
        const start = getFirstKeyStartProps(prev);
        fixFlowSeqItems(fc);
        const sep = fc.end.splice(1, fc.end.length);
        sep.push(this.sourceToken);
        const map2 = {
          type: "block-map",
          offset: fc.offset,
          indent: fc.indent,
          items: [{ start, key: fc, sep }]
        };
        this.onKeyLine = true;
        this.stack[this.stack.length - 1] = map2;
      } else {
        yield* this.lineEnd(fc);
      }
    }
  }
  flowScalar(type) {
    if (this.onNewLine) {
      let nl = this.source.indexOf("\n") + 1;
      while (nl !== 0) {
        this.onNewLine(this.offset + nl);
        nl = this.source.indexOf("\n", nl) + 1;
      }
    }
    return {
      type,
      offset: this.offset,
      indent: this.indent,
      source: this.source
    };
  }
  startBlockValue(parent) {
    switch (this.type) {
      case "alias":
      case "scalar":
      case "single-quoted-scalar":
      case "double-quoted-scalar":
        return this.flowScalar(this.type);
      case "block-scalar-header":
        return {
          type: "block-scalar",
          offset: this.offset,
          indent: this.indent,
          props: [this.sourceToken],
          source: ""
        };
      case "flow-map-start":
      case "flow-seq-start":
        return {
          type: "flow-collection",
          offset: this.offset,
          indent: this.indent,
          start: this.sourceToken,
          items: [],
          end: []
        };
      case "seq-item-ind":
        return {
          type: "block-seq",
          offset: this.offset,
          indent: this.indent,
          items: [{ start: [this.sourceToken] }]
        };
      case "explicit-key-ind": {
        this.onKeyLine = true;
        const prev = getPrevProps(parent);
        const start = getFirstKeyStartProps(prev);
        start.push(this.sourceToken);
        return {
          type: "block-map",
          offset: this.offset,
          indent: this.indent,
          items: [{ start, explicitKey: true }]
        };
      }
      case "map-value-ind": {
        this.onKeyLine = true;
        const prev = getPrevProps(parent);
        const start = getFirstKeyStartProps(prev);
        return {
          type: "block-map",
          offset: this.offset,
          indent: this.indent,
          items: [{ start, key: null, sep: [this.sourceToken] }]
        };
      }
    }
    return null;
  }
  atIndentedComment(start, indent) {
    if (this.type !== "comment")
      return false;
    if (this.indent <= indent)
      return false;
    return start.every((st) => st.type === "newline" || st.type === "space");
  }
  *documentEnd(docEnd) {
    if (this.type !== "doc-mode") {
      if (docEnd.end)
        docEnd.end.push(this.sourceToken);
      else
        docEnd.end = [this.sourceToken];
      if (this.type === "newline")
        yield* this.pop();
    }
  }
  *lineEnd(token) {
    switch (this.type) {
      case "comma":
      case "doc-start":
      case "doc-end":
      case "flow-seq-end":
      case "flow-map-end":
      case "map-value-ind":
        yield* this.pop();
        yield* this.step();
        break;
      case "newline":
        this.onKeyLine = false;
      // fallthrough
      case "space":
      case "comment":
      default:
        if (token.end)
          token.end.push(this.sourceToken);
        else
          token.end = [this.sourceToken];
        if (this.type === "newline")
          yield* this.pop();
    }
  }
};

// node_modules/yaml/browser/dist/public-api.js
function parseOptions(options) {
  const prettyErrors = options.prettyErrors !== false;
  const lineCounter = options.lineCounter || prettyErrors && new LineCounter() || null;
  return { lineCounter, prettyErrors };
}
function parseDocument(source, options = {}) {
  const { lineCounter, prettyErrors } = parseOptions(options);
  const parser = new Parser(lineCounter?.addNewLine);
  const composer = new Composer(options);
  let doc = null;
  for (const _doc of composer.compose(parser.parse(source), true, source.length)) {
    if (!doc)
      doc = _doc;
    else if (doc.options.logLevel !== "silent") {
      doc.errors.push(new YAMLParseError(_doc.range.slice(0, 2), "MULTIPLE_DOCS", "Source contains multiple documents; please use YAML.parseAllDocuments()"));
      break;
    }
  }
  if (prettyErrors && lineCounter) {
    doc.errors.forEach(prettifyError(source, lineCounter));
    doc.warnings.forEach(prettifyError(source, lineCounter));
  }
  return doc;
}

// scanner/src/yaml.ts
var MAX_DEPTH = 64;
function invalid() {
  throw new Error("Invalid YAML");
}
function parseYaml(text, mark) {
  if (/^(\.\.\.)(?=[\t ]|$)/m.test(text)) return invalid();
  const lines = new LineCounter();
  let doc;
  try {
    doc = parseDocument(text, {
      version: "1.2",
      schema: "core",
      uniqueKeys: false,
      lineCounter: lines,
      prettyErrors: false,
      logLevel: "silent"
    });
  } catch {
    return invalid();
  }
  if (doc.errors.length || doc.warnings.length || doc.directives.yaml?.explicit) return invalid();
  const documentEnd = doc.range?.[2] ?? text.length;
  for (const match of text.matchAll(/^---(?=[\t ]|$)/gm)) {
    if (match.index !== void 0 && match.index >= documentEnd) return invalid();
  }
  const convert = (node, depth) => {
    if (node === null) return null;
    if (depth > MAX_DEPTH || isAlias(node) || node.tag !== void 0 || node.anchor !== void 0) return invalid();
    if (isScalar(node)) {
      const value = node.value;
      if (value === null || typeof value === "string" || typeof value === "boolean") return value;
      if (typeof value === "number" && Number.isFinite(value)) return value;
      return invalid();
    }
    if (isSeq(node)) {
      const out = [];
      for (let i = 0; i < node.items.length; i++) {
        const child = node.items[i];
        const value = convert(child, depth + 1);
        if (mark) mark(out, String(i), sourceLine(child));
        out.push(value);
      }
      return out;
    }
    if (isMap(node)) {
      const out = {};
      const seen = /* @__PURE__ */ new Set();
      for (const pair of node.items) {
        if (!isScalar(pair.key) || pair.key.tag !== void 0 || pair.key.anchor !== void 0 || typeof pair.key.value !== "string") return invalid();
        const key = pair.key.value;
        if (key === "<<" || seen.has(key)) return invalid();
        seen.add(key);
        const valueNode = pair.value;
        const value = convert(valueNode, depth + 1);
        Object.defineProperty(out, key, { value, enumerable: true, configurable: true, writable: true });
        if (mark) mark(out, key, sourceLine(valueNode ?? pair.key));
      }
      return out;
    }
    return invalid();
  };
  const sourceLine = (node) => {
    const offset = node.range?.[0];
    return typeof offset === "number" ? lines.linePos(offset).line : 1;
  };
  return convert(doc.contents, 0);
}

// scanner/src/inputs.ts
import fs from "node:fs";
import path3 from "node:path";

// node_modules/smol-toml/dist/error.js
function getLineColFromPtr(string2, ptr) {
  let lines = string2.slice(0, ptr).split(/\r?\n/);
  return [lines.length, lines.pop().length + 1];
}
function makeCodeBlock(string2, line, column) {
  let lines = string2.split(/\r?\n/);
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
function parse2(toml, options = {}) {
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
import path2 from "node:path";

// scanner/src/model.ts
var isMap2 = (value) => typeof value === "object" && value !== null && !Array.isArray(value) && !(value instanceof Date);
function decodeJsonField(value) {
  try {
    return JSON.parse(value);
  } catch {
    return void 0;
  }
}
var tlsVariables = ["NODE_TLS_REJECT_UNAUTHORIZED", "PYTHONHTTPSVERIFY", "GIT_SSL_NO_VERIFY"];

// scanner/src/profiles.ts
function importLayout(doc, layout) {
  if (isMap2(doc)) {
    if (layout === "settings.mcp.servers[]" && !Object.hasOwn(doc, "settings")) return "single";
    if (layout === "qwenpaw-card" && Object.hasOwn(doc, "mcpServers") && !Object.hasOwn(doc, "endpoint") && !Object.hasOwn(doc, "protocol")) return "mcpServers";
    if (layout === "llama-cpp" && isMap2(doc.mcpServers) && !(isMap2(doc.config) && Object.hasOwn(doc.config, "mcpServers"))) return "llama-server";
  }
  return layout;
}
var agentFields = ["agent_settings.mcp_server_config", "deep_research_agent.mcp_server_config"];
function browserUse(doc, visit3) {
  const fields = agentFields.filter((key) => Object.hasOwn(doc, key));
  if (Object.hasOwn(doc, "mcpServers")) visit3(doc.mcpServers, "mcpServers");
  else if (!fields.length) {
    if (!Object.keys(doc).some((key) => /^(agent_settings|deep_research_agent|browser_settings)\./.test(key)))
      visit3(doc, "servers");
    return;
  }
  for (const key of fields) {
    const value = doc[key];
    const config = value === null || value === "" ? {} : typeof value === "string" ? decodeJsonField(value) : void 0;
    const list = isMap2(config) && Object.hasOwn(config, "mcpServers") ? config.mcpServers : config;
    visit3(list, '["' + key + '"]', false, { parent: doc, key });
  }
}
function llamaSettings(doc, exported, visit3) {
  const settings2 = exported ? doc.config : doc;
  const label = exported ? "config.mcpServers" : "mcpServers";
  if (!isMap2(settings2) || exported && (doc.version !== 1 || Object.hasOwn(doc, "mcpServers")))
    return visit3(void 0, label);
  if (!Object.hasOwn(settings2, "mcpServers")) return;
  const value = settings2.mcpServers;
  if (typeof value !== "string") return visit3(value, label, true);
  visit3(value.trim() ? decodeJsonField(value) : [], label, true, { parent: settings2, key: "mcpServers" });
}
function flowise(doc, visit3) {
  const sections = ["ChatFlow", "AgentFlow", "AgentFlowV2", "AssistantFlow"].filter((key) => Object.hasOwn(doc, key));
  if (!sections.length && !Object.hasOwn(doc, "nodes")) return visit3([doc], "server", true);
  let unresolved = false;
  function graph(flow, prefix, outer) {
    if (!isMap2(flow) || !Array.isArray(flow.nodes)) return visit3(void 0, prefix);
    function tool(name, inputs, label) {
      if (name === "customMcpServerTool") {
        if (isMap2(inputs) && typeof inputs.mcpServerId === "string" && inputs.mcpServerId.trim()) unresolved = true;
        else visit3(void 0, label);
      } else if (name === "customMCP") {
        if (!isMap2(inputs)) return visit3(void 0, label);
        const config = inputs.mcpServerConfig;
        const encoded = typeof config === "string" ? { parent: inputs, key: "mcpServerConfig" } : void 0;
        visit3([typeof config === "string" ? decodeJsonField(config) : config], label + ".mcpServerConfig", true, outer ?? encoded);
      }
    }
    flow.nodes.forEach((node, index) => {
      const label = prefix + "nodes[" + (index + 1) + "]";
      if (!isMap2(node) || !isMap2(node.data)) return visit3(void 0, label);
      const { name, inputs } = node.data;
      if (name === "agentAgentflow" && isMap2(inputs) && inputs.agentTools != null) {
        if (!Array.isArray(inputs.agentTools)) return visit3(void 0, label);
        inputs.agentTools.forEach((entry, i) => {
          if (!isMap2(entry)) return visit3(void 0, label);
          tool(entry.agentSelectedTool, entry.agentSelectedToolConfig, label + ".agentTools[" + (i + 1) + "]");
        });
      } else if (name === "toolAgentflow" && isMap2(inputs)) {
        tool(
          inputs.selectedTool || inputs.toolAgentflowSelectedTool,
          inputs.selectedToolConfig || inputs.toolAgentflowSelectedToolConfig,
          label
        );
      } else tool(name, inputs, label);
    });
  }
  visit3([], "nodes", true);
  if (!sections.length) graph(doc, "");
  for (const key of sections) {
    const rows = doc[key];
    if (!Array.isArray(rows)) {
      visit3(void 0, key);
      continue;
    }
    rows.forEach((row, i) => {
      if (!isMap2(row) || typeof row.flowData !== "string") return visit3(void 0, key);
      graph(decodeJsonField(row.flowData), key + "[" + (i + 1) + "].flowData.", { parent: row, key: "flowData" });
    });
  }
  if (unresolved) return "unresolved";
}
function isEndpoint(value) {
  return isMap2(value) && (typeof value.command === "string" || typeof value.url === "string");
}
function isProjectServer(value) {
  return isEndpoint(value) && !Object.entries(value).some(([key, child]) => key !== "env" && key !== "headers" && isEndpoint(child));
}
function selectServers(doc, layout, visit3) {
  if (layout === "huggingchat-ui" || (layout === "nomi" || layout === "llama-cpp") && Array.isArray(doc))
    return visit3(doc, "servers", true);
  if (!isMap2(doc)) return visit3(void 0, "servers");
  if (layout === "flowise") return flowise(doc, visit3);
  if (layout === "langflow") {
    if (Object.hasOwn(doc, "mcpServers")) return visit3(doc.mcpServers, "mcpServers");
    const endpoint2 = (v) => isMap2(v) && (Object.hasOwn(v, "command") || Object.hasOwn(v, "url"));
    const named = Object.entries(doc).filter(([, value2]) => endpoint2(value2));
    if (named.length) return visit3(Object.fromEntries(named), "servers");
    if (endpoint2(doc)) visit3([doc], "server", true);
    return;
  }
  if (layout === "deepchat" || layout === "ragflow") {
    if (Object.hasOwn(doc, "mcpServers")) visit3(doc.mcpServers, "mcpServers");
    return;
  }
  if (layout === "sim" || layout === "weknora") {
    if (Object.hasOwn(doc, "mcpServers")) return visit3(doc.mcpServers, "mcpServers");
    if (Object.hasOwn(doc, "url")) visit3([doc], "server", true);
    return;
  }
  if (layout === "browser-use") return browserUse(doc, visit3);
  if (layout === "llama-ui" || layout === "llama-cpp")
    return llamaSettings(doc, layout === "llama-cpp" && Object.hasOwn(doc, "config"), visit3);
  if (layout === "llama-server") return visit3(doc.mcpServers, "mcpServers");
  if (layout === "qwenpaw-card") {
    if (doc.protocol === "mcp") visit3([doc], "driver", true);
    return;
  }
  if (layout === "note-gen" || layout === "nomi") {
    if (layout === "note-gen" && Object.hasOwn(doc, "mcp.servers"))
      visit3(doc["mcp.servers"], '["mcp.servers"]', true);
    if (Object.hasOwn(doc, "mcpServers")) visit3(doc.mcpServers, "mcpServers");
    return;
  }
  if (layout === "wrapped-map" || layout === "copilot-project") {
    if (Object.hasOwn(doc, "mcpServers") && !(layout === "copilot-project" && isProjectServer(doc.mcpServers)))
      return visit3(doc.mcpServers, "mcpServers");
    return visit3(doc, "servers");
  }
  if (layout === "project-servers") {
    if (Object.hasOwn(doc, "servers")) visit3(doc.servers, "servers", true);
    if (Object.hasOwn(doc, "mcp_servers")) visit3(doc.mcp_servers, "mcp_servers");
    if (Object.hasOwn(doc, "mcpServers")) visit3(doc.mcpServers, "mcpServers");
    return;
  }
  if (layout === "map") return visit3(doc, "servers");
  if (layout === "single") return visit3([doc], "server", true);
  if (layout === "either") {
    for (const key of ["servers", "mcpServers"]) if (Object.hasOwn(doc, key)) visit3(doc[key], key);
    return;
  }
  if (layout === "amp.mcpServers") {
    if (Object.hasOwn(doc, layout)) visit3(doc[layout], layout);
    return;
  }
  if (layout === "opencode") {
    if (!Object.hasOwn(doc, "mcp")) return;
    const mcp = doc.mcp;
    if (isMap2(mcp) && Object.hasOwn(mcp, "servers")) visit3(mcp.servers, "mcp.servers");
    else visit3(mcp, "mcp");
    return;
  }
  const label = layout.replace(/\[\]$/, "");
  let value = doc;
  for (const key of label.split(".")) {
    if (!isMap2(value)) return visit3(void 0, label);
    if (!Object.hasOwn(value, key)) return;
    value = value[key];
  }
  visit3(value, label, layout.endsWith("[]"));
}
function transportType(value) {
  return value === "streamable_http" || value === "streamableHttp" || value === "streamable" ? "streamable-http" : value;
}
function entryLayout(layout, prefix, entry) {
  if (layout === "weknora" && prefix === "mcpServers") return "mcpServers";
  if (layout === "ragflow" && isMap2(entry) && !Object.hasOwn(entry, "url")) return "mcpServers";
  return layout;
}
function hasLegacyBindings(values) {
  return Object.hasOwn(values, "public") || Object.hasOwn(values, "secret_refs");
}
var credentialReference = "$CREDENTIAL";
function driverBindings(values) {
  if (!isMap2(values)) return values;
  if (hasLegacyBindings(values)) {
    const literals = values.public ?? {};
    const refs = values.secret_refs ?? {};
    if (!isMap2(literals) || !isMap2(refs) || Object.keys(values).some((k) => k !== "public" && k !== "secret_refs"))
      return null;
    const entries = Object.entries(refs);
    if (entries.some(([key, ref]) => Object.hasOwn(literals, key) || typeof ref !== "string" || !ref.trim()))
      return null;
    return { ...literals, ...Object.fromEntries(entries.map(([key]) => [key, credentialReference])) };
  }
  return Object.fromEntries(Object.entries(values).map(([key, spec]) => {
    if (isMap2(spec)) {
      if (spec.source === "literal" && typeof spec.value === "string") return [key, spec.value];
      if (spec.source === "credential" && typeof spec.field === "string" && spec.field.trim() && (spec.format === void 0 || typeof spec.format === "string" && spec.format.includes("{value}")))
        return [key, credentialReference];
    }
    return [key, spec];
  }));
}
function nativeServer(raw, endpoint2, card) {
  if (raw.enabled !== void 0 && typeof raw.enabled !== "boolean") return null;
  if (card && typeof raw.name !== "string") return null;
  const type = card ? transportType(endpoint2.transport ?? "stdio") : endpoint2.type;
  if (type === "stdio") {
    if (endpoint2.url !== void 0) return null;
    return {
      enabled: raw.enabled,
      type,
      command: endpoint2.command,
      args: endpoint2.args,
      env: card ? driverBindings(endpoint2.env) : endpoint2.env
    };
  }
  const remote = type === "http" || card && (type === "sse" || type === "streamable-http");
  if (!remote || endpoint2.command !== void 0) return null;
  return {
    enabled: raw.enabled,
    type,
    url: endpoint2.url,
    headers: card ? driverBindings(endpoint2.headers) : endpoint2.headers
  };
}
function chatHeaders(value) {
  if (!Array.isArray(value)) return value;
  const headers = /* @__PURE__ */ Object.create(null);
  const seen = /* @__PURE__ */ new Set();
  for (const pair of value) {
    if (!isMap2(pair) || typeof pair.key !== "string" || !pair.key.trim() || typeof pair.value !== "string") return null;
    const key = pair.key.trim();
    if (seen.has(key.toLowerCase())) return null;
    seen.add(key.toLowerCase());
    headers[key] = pair.value;
  }
  return headers;
}
function profileFields(raw, layout) {
  if (layout === "llama-server" || layout === "llama-ui" || layout === "llama-cpp" || layout === "huggingchat-ui" || layout === "sim" || layout === "weknora" || layout === "ragflow") {
    return {
      native: false,
      source: raw,
      vector: false,
      headerSource: raw,
      headers: "headers",
      env: "env",
      url: "url",
      command: "command"
    };
  }
  if (layout === "settings.mcp.servers[]" || layout === "qwenpaw-card") {
    const endpoint2 = layout === "qwenpaw-card" ? raw.endpoint : raw.transport;
    if (!isMap2(endpoint2)) return null;
    return {
      native: true,
      source: endpoint2,
      vector: false,
      headerSource: endpoint2,
      headers: "headers",
      env: "env",
      url: "url",
      command: "command"
    };
  }
  const goose = layout === "extensions";
  const vector = Array.isArray(raw.command);
  const auth = layout === "mcp_servers[]" && isMap2(raw.auth) ? raw.auth : void 0;
  const options = layout === "continue" && raw.requestOptions !== void 0 ? raw.requestOptions : raw.requestInit;
  const request = isMap2(options) ? options : void 0;
  const headerSource = auth?.headers !== void 0 ? auth : request?.headers !== void 0 ? request : raw;
  const headers = layout === "deepchat" && raw.customHeaders !== void 0 ? "customHeaders" : headerSource === raw && raw.requestHeaders !== void 0 ? "requestHeaders" : "headers";
  const env = goose ? "envs" : raw.environment !== void 0 ? "environment" : "env";
  const url = goose ? "uri" : raw.baseUrl !== void 0 ? "baseUrl" : raw.base_url !== void 0 ? "base_url" : "url";
  const command2 = goose ? "cmd" : raw.executable !== void 0 ? "executable" : "command";
  return { native: false, source: raw, vector, headerSource, headers, env, url, command: command2 };
}
function profileServer(raw, layout) {
  if (layout === "ragflow") {
    if (raw.authorization_token !== void 0 && typeof raw.authorization_token !== "string") return null;
    return { url: raw.url, type: transportType(raw.type), headers: raw.headers, ragflowVariables: raw };
  }
  if (layout === "weknora") {
    if (raw.command !== void 0) return null;
    const type = raw.type ?? raw.transport;
    return {
      url: raw.url,
      headers: raw.headers,
      type: type === "http-streamable" ? "streamable-http" : transportType(type)
    };
  }
  if (layout === "continue" && (raw.requestOptions !== void 0 && !isMap2(raw.requestOptions) || raw.apiKey !== void 0 && typeof raw.apiKey !== "string")) return null;
  if (layout === "huggingchat-ui" || layout === "sim") {
    if (raw.command !== void 0) return null;
    return { url: raw.url, headers: layout === "huggingchat-ui" ? chatHeaders(raw.headers) : raw.headers };
  }
  if (layout === "llama-server")
    return { command: raw.command, args: raw.args, env: raw.env };
  if (layout === "llama-cpp" || layout === "llama-ui") {
    if (raw.enabled !== void 0 && typeof raw.enabled !== "boolean") return null;
    let headers2 = raw.headers;
    if (typeof headers2 === "string") {
      if (!headers2.trim()) headers2 = void 0;
      else {
        headers2 = decodeJsonField(headers2);
        if (!isMap2(headers2)) return null;
      }
    }
    return { url: raw.url, headers: headers2, enabled: raw.enabled };
  }
  const fields = profileFields(raw, layout);
  if (!fields) return null;
  if (fields.native) return nativeServer(raw, fields.source, layout === "qwenpaw-card");
  const { vector, headerSource, headers, env, url, command: command2 } = fields;
  if (headers === "customHeaders" && (headerSource !== raw || raw.requestHeaders !== void 0)) return null;
  if (command2 !== "command" && raw.command !== void 0) return null;
  if (vector && raw.args !== void 0) return null;
  if (headerSource !== raw && raw.requestHeaders !== void 0) return null;
  if (url === "baseUrl" && raw.base_url !== void 0) return null;
  if (Array.isArray(raw.command) && !raw.command.length) return null;
  if ((headerSource !== raw || headers !== "headers") && raw.headers !== void 0) return null;
  if (env !== "env" && raw.env !== void 0 || url !== "url" && raw.url !== void 0) return null;
  const transport = raw.type ?? raw.transport ?? raw.protocol;
  return {
    ...raw,
    type: transportType(transport),
    command: Array.isArray(raw.command) ? raw.command[0] : raw[command2],
    args: Array.isArray(raw.command) ? raw.command.slice(1) : raw.args,
    env: raw[env],
    headers: headerSource[headers],
    url: raw[url]
  };
}

// scanner/src/source-lines.ts
var maxEntries = 3e5;
var SourceLines = class {
  constructor(root) {
    this.root = root;
  }
  root;
  lines = /* @__PURE__ */ new WeakMap();
  relative(full) {
    const relative = path2.relative(this.root, full);
    const parts = relative.split(path2.sep);
    if (path2.isAbsolute(relative) || parts.some((part) => part === ".." || part.toLowerCase() === ".git" || /[\\:\x00-\x1f\x7f-\x9f\u2028\u2029]/.test(part)))
      throw Object.assign(new Error(), { code: "OUTSIDE_REPOSITORY" });
    return parts.map(encodeURIComponent).join("/");
  }
  marker(full, keepFirst = false) {
    const uri = this.relative(full);
    let count = 0;
    return (parent, key, line) => {
      if (++count > maxEntries) throw Object.assign(new Error(), { code: "LOCATION_LIMIT" });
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
function indexJson(text, doc, mark, strict = false) {
  const stack = [];
  let count = 0;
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
        const key2 = JSON.parse(token);
        if (frame.keys?.has(key2)) throw Object.assign(new Error(), { code: "DUPLICATE_KEY" });
        frame.keys?.add(key2);
        frame.key = key2;
        continue;
      }
      const key = frame.key ?? String(frame.index++);
      frame.key = void 0;
      const parent = frame.value;
      value = void 0;
      if ((isMap2(parent) || Array.isArray(parent)) && Object.hasOwn(parent, key)) {
        if (strict && ++count > maxEntries) throw Object.assign(new Error(), { code: "LOCATION_LIMIT" });
        mark?.(parent, key, line);
        value = Array.isArray(parent) ? parent[Number(key)] : parent[key];
        if (strict && typeof value === "number" && (!Number.isFinite(value) || Number.isInteger(value) && !Number.isSafeInteger(value)))
          throw Object.assign(new Error(), { code: "UNSAFE_NUMBER" });
      }
    }
    if (token === "{" || token === "[") {
      if (stack.length >= 64) throw Object.assign(new Error(), { code: "LOCATION_LIMIT" });
      stack.push({ value, index: token === "[" ? 0 : -1, keys: strict && token === "{" ? /* @__PURE__ */ new Set() : void 0 });
    }
  }
}
function serverLocator(lines, list, key, raw, codex, layout) {
  const server = lines.get(list, key);
  if (!isMap2(raw)) return () => server;
  const locate = entryLocator(lines, raw, server, codex, layout);
  return (field, member) => {
    if (field.startsWith(".oauth.")) return lines.get(raw.oauth, field.slice(".oauth.".length)) ?? server;
    if (field === ".apiKey.key") return lines.get(raw.apiKey, "key") ?? server;
    if (codex && field.startsWith(".tools[") && typeof member === "string" && isMap2(raw.tools))
      return lines.get(raw.tools[member], "approval_mode") ?? server;
    return locate(field, member);
  };
}
function entryLocator(lines, raw, server, codex, layout) {
  if (layout) {
    const fields = profileFields(raw, layout);
    if (!fields) return () => server;
    const { source } = fields;
    const launch2 = lines.get(source, fields.command) ?? lines.get(source, fields.url);
    const fallback = fields.native ? launch2 ?? server : server ?? launch2;
    return (field, member) => {
      const arg = /^\.args\[(\d+)\]$/.exec(field);
      const name = arg ? "args" : field.slice(1);
      const item = arg?.[1] ?? member;
      if (layout === "ragflow" && name === "variables" && item !== void 0)
        return lines.get(raw, item) ?? fallback;
      if (fields.vector && (name === "args" || name === "command")) {
        const index = name === "args" && item !== void 0 ? Number(item) + 1 : 0;
        return lines.get(raw.command, index) ?? fallback;
      }
      const parent = name === "enabled" ? raw : name === "headers" ? fields.headerSource : source;
      const actual = name === "command" || name === "headers" || name === "url" || name === "env" ? fields[name] : name;
      const values = parent[actual];
      if (layout === "huggingchat-ui" && name === "headers" && Array.isArray(values)) {
        const header = values.find((pair) => pair.key.trim() === item);
        return lines.get(header, "value") ?? fallback;
      }
      if (layout === "qwenpaw-card" && item !== void 0 && isMap2(values)) {
        if (hasLegacyBindings(values))
          return lines.get(values.public, item) ?? lines.get(values.secret_refs, item) ?? fallback;
        const binding = values[item];
        if (isMap2(binding) && binding.source === "literal") return lines.get(binding, "value") ?? fallback;
      }
      const point = item === void 0 ? void 0 : lines.get(values, item);
      return point ?? lines.get(parent, actual) ?? fallback;
    };
  }
  const zed = !codex && isMap2(raw.command) && typeof raw.command.path === "string" ? raw.command : void 0;
  const transport = !codex && !zed && isMap2(raw.transport) ? raw.transport : void 0;
  return (field, member) => {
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
  const positions = /* @__PURE__ */ new WeakMap();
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
        key = String(parse2("key = " + text.slice(start, offset)).key);
      } else {
        while (offset < text.length && /[A-Za-z0-9_-]/.test(text[offset])) advance();
        key = text.slice(start, offset);
      }
      if (isMap2(parent) && Object.hasOwn(parent, key)) {
        mark(parent, key, line);
        parent = parent[key];
      } else parent = void 0;
      trivia();
      if (text[offset] !== ".") break;
      if (Array.isArray(parent)) parent = parent[(positions.get(parent) ?? 0) - 1];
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
        if (Array.isArray(table)) {
          const index = positions.get(table) ?? 0;
          positions.set(table, index + 1);
          mark(table, String(index), line);
          table = table[index];
        } else table = void 0;
      }
    } else assignment2(table);
    trivia();
  }
}

// scanner/src/inputs.ts
var MAX_BYTES = 8 * 1024 * 1024;
var MAX_WALK_DIRS = 2e3;
var MAX_WALK_DEPTH = 5;
var MAX_DISCOVERY_ENTRIES = 512;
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
var templates = clients.flatMap((profile) => {
  if (!Array.isArray(profile.paths)) return [];
  const patterns = profile.paths.map((p) => typeof p === "string" ? { root: p, directory: void 0 } : p);
  return patterns.map((pattern) => {
    const [base, ...parts] = pattern.root.split("/");
    const scope = base === "." ? "project" : "user";
    const sameScope = patterns.filter((p) => p.root.startsWith("./") === (scope === "project"));
    const suffix = sameScope.length > 1 ? " #" + (sameScope.indexOf(pattern) + 1) : "";
    const input = {
      source: profile.name + " " + scope + suffix,
      origin: { client: profile.name, scope },
      layout: profile.layout,
      shared: profile.shared,
      directory: pattern.directory
    };
    return { base, parts, input };
  });
});
var projects = templates.filter((t) => t.base === ".");
var exportProfiles = new Map(clients.map((client2) => [client2.id, client2]));
var sharedProjectLabel = "Claude Code / VS Code";
var vscodeProfile = /^-?[0-9a-f]{1,8}$/;
var qwenPawCards = ["workspaces", "default", "drivers", "mcp"];
function exportsDirectory(root, scope, join) {
  return {
    source: "Client exports " + scope,
    file: join(root, ".mcp-security-audit", "clients"),
    origin: { client: null, scope },
    directory: "exports"
  };
}
function projectInputs(root, join) {
  const project = (source, client2, file, shared = false) => ({ source, file, origin: { client: client2, scope: "project" }, shared });
  const convention = (name, source, client2, layout) => ({ ...project(source, client2, join(root, name)), layout });
  return {
    root: convention(".mcp.json", "Claude Code project", sharedProjectLabel, "shared-mcp"),
    mcp: convention("mcp.json", "Shared project mcp.json", "Shared MCP project", "either"),
    servers: convention("mcp_servers.json", "Shared project mcp_servers.json", "Shared MCP project", "project-servers"),
    cursor: project("Cursor project", "Cursor", join(root, ".cursor", "mcp.json")),
    vscode: project("VS Code project", "VS Code", join(root, ".vscode", "mcp.json")),
    gemini: project("Gemini CLI project", "Gemini CLI", join(root, ".gemini", "settings.json"), true),
    settings: project("VS Code workspace settings", "VS Code", join(root, ".vscode", "settings.json"), true),
    codex: project("Codex project", "Codex", join(root, ".codex", "config.toml"), true)
  };
}
function explicitInput(source, file) {
  const client2 = file.toLowerCase().endsWith(".toml") ? "Codex" : null;
  const normalized = path3.resolve(file);
  const name = path3.basename(normalized);
  const directory = path3.dirname(normalized);
  const parent = path3.basename(directory);
  const project = name === ".mcp.json" || name === "mcp.json" && parent === ".github";
  const profile = vscodeProfile.test(parent) && path3.basename(path3.dirname(directory)) === "profiles";
  const user = profile ? path3.dirname(path3.dirname(directory)) : directory;
  const editor = parent === ".vscode" || path3.basename(user) === "User" && ["Code", "Code - Insiders"].includes(path3.basename(path3.dirname(user)));
  const owner = path3.basename(path3.dirname(directory));
  const clientHint = name === "mcp.json" && parent === ".cursor" ? "Cursor" : (name === "mcp.json" || name === "settings.json") && editor ? "VS Code" : name === ".claude.json" || name === "managed-mcp.json" ? "Claude Code" : name === "mcp-config.json" && parent === ".copilot" ? "GitHub Copilot CLI" : name === "settings.json" && parent === ".gemini" ? "Gemini CLI" : name === "settings.json" && parent === ".qwen" ? "Qwen Code" : name === "mcp.json" && parent === "settings" && owner === ".kiro" ? "Kiro" : name === "mcp.json" && parent === ".roo" ? "Roo Code" : name === "mcp_settings.json" && parent === "settings" && owner === "rooveterinaryinc.roo-cline" ? "Roo Code" : name === "librechat.yaml" ? "LibreChat" : void 0;
  const layout = project ? "shared-mcp" : name === "opencode.json" || name === "opencode.jsonc" ? "opencode" : void 0;
  return { source, file, origin: { client: client2, scope: "unknown", clientHint }, layout };
}
function candidates(platform, home, cwd, env) {
  const win = platform === "win32";
  const paths = win ? path3.win32 : path3.posix;
  const join = (base, ...parts) => /^[\\/]{2}/.test(base) ? base : paths.join(base, ...parts);
  const app = win ? env.APPDATA || join(home, "AppData", "Roaming") : platform === "darwin" ? join(home, "Library", "Application Support") : env.XDG_CONFIG_HOME || join(home, ".config");
  const xdg = win ? app : env.XDG_CONFIG_HOME || join(home, ".config");
  const bases = {
    ".": cwd,
    "~": home,
    $config: xdg,
    $app: app,
    $local: win ? env.LOCALAPPDATA || join(home, "AppData", "Local") : xdg,
    $data: win || platform === "darwin" ? app : env.XDG_DATA_HOME || join(home, ".local", "share")
  };
  const managed = win ? join(env.ProgramFiles || env.PROGRAMFILES || "C:\\Program Files", "ClaudeCode") : platform === "darwin" ? "/Library/Application Support/ClaudeCode" : "/etc/claude-code";
  const user = (source, file, client2 = source, shared = false) => ({ source, file, origin: { client: client2, scope: "user" }, shared });
  const extension = (id, name) => join(app, "Code", "User", "globalStorage", id, "settings", name);
  const continueHome = env.CONTINUE_GLOBAL_DIR || join(home, ".continue");
  const { root, cursor, vscode, codex, gemini, settings: settings2, mcp, servers } = projectInputs(cwd, join);
  const deployment = [];
  if (env.LLAMA_ARG_MCP_SERVERS_CONFIG) deployment.push({
    ...user(llamaServer, env.LLAMA_ARG_MCP_SERVERS_CONFIG),
    layout: "llama-server",
    configuredJson: true
  });
  if (env.LLAMA_ARG_UI_CONFIG_FILE) deployment.push({
    ...user("llama.cpp UI defaults", env.LLAMA_ARG_UI_CONFIG_FILE, llamaCpp.name, true),
    layout: "llama-ui",
    configuredJson: true
  });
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
    settings2,
    user("Cline", extension("saoudrizwan.claude-dev", "cline_mcp_settings.json")),
    user("Roo Code", extension("rooveterinaryinc.roo-cline", "mcp_settings.json")),
    user("Zed", join(win ? app : xdg, win ? "Zed" : "zed", "settings.json"), "Zed", true),
    user("Continue", join(continueHome, "config.json"), "Continue", true),
    user("Gemini CLI user", join(home, ".gemini", "settings.json"), "Gemini CLI", true),
    gemini,
    user("Codex user", join(env.CODEX_HOME || join(home, ".codex"), "config.toml"), "Codex", true),
    codex,
    user("VS Code Copilot", join(env.COPILOT_HOME || join(home, ".copilot"), "mcp-config.json"), "GitHub Copilot CLI"),
    user("Cline CLI", env.CLINE_MCP_SETTINGS_PATH || join(home, ".cline", "data", "settings", "cline_mcp_settings.json"), "Cline"),
    { ...user("Continue YAML", join(continueHome, "config.yaml"), "Continue", true), layout: "mcpServers[]" },
    mcp,
    servers,
    { ...user("Continue user", join(continueHome, "mcpServers"), "Continue"), directory: "continue", layout: "continue" },
    { ...user("VS Code profile", join(app, "Code", "User", "profiles"), "VS Code"), directory: "vscode" },
    user("VS Code Insiders user", join(app, "Code - Insiders", "User", "mcp.json"), "VS Code"),
    { ...user("VS Code Insiders profile", join(app, "Code - Insiders", "User", "profiles"), "VS Code"), directory: "vscode" },
    exportsDirectory(home, "user", join),
    exportsDirectory(cwd, "project", join),
    ...templates.map(({ input, base, parts }) => {
      const file = win && base === "~" && parts[0] === ".gitlab" ? join(app, "GitLab", ...parts.slice(1)) : join(bases[base], ...parts);
      return { ...input, file };
    }),
    // A launch variable must not hide an existing project's declarations.
    ...deployment
  ];
}
function locations(platform, home, cwd, env = {}) {
  return candidates(platform, home, cwd, env).filter((input) => !input.directory).map(({ source, file }) => [source, file]);
}
function defaultLocations(platform, client2) {
  const { join, sep } = platform === "win32" ? path3.win32 : path3.posix;
  const patterns = {
    studio: "AndroidStudio[Preview]<version>/mcp.json",
    vscode: "<profile>/mcp.json",
    continue: "**/*.{json,yaml,yml}",
    archon: "*.json",
    openakita: "<server>/SERVER_METADATA.json",
    qwenpaw: join(...qwenPawCards, "*.{yaml,yml}")
  };
  const includeShared = client2 === "Claude Code" || client2 === "VS Code" || client2 === "GitHub Copilot CLI";
  return candidates(platform, "~", ".", {}).flatMap(({ file, directory, origin }) => {
    if (directory === "exports" || origin.client !== client2 && !(includeShared && origin.client === sharedProjectLabel))
      return [];
    const target = directory ? join(file, patterns[directory]) : file;
    return [origin.scope === "project" ? "." + sep + target : target];
  });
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
  NOT_DIRECTORY: "Expected a configuration or workspace directory.",
  DISCOVERY_LIMIT: "Directory size or depth exceeded the discovery limit. Select individual files with --path.",
  TOO_LARGE: "Configuration exceeds the 8 MiB limit.",
  CHANGED: "File size changed during the scan. Retry after saving.",
  INVALID_BASELINE: "Invalid baseline version, scope or server evidence. Export a new baseline for this input.",
  INVALID_POLICY: "Invalid policy version, rule, exception scope or expiry date.",
  INVALID_PERMISSIONS: "Unsupported permission declaration. Check tool lists, directory restrictions and enablement settings.",
  COMPARISON_LIMIT: "Baseline comparison exceeded the server, grant or size limit.",
  INCOMPLETE_COMPARISON: "Comparison requires a complete configuration or a recognized empty server list.",
  INVALID_LOCKFILE: "Expected an npm lockfile with lockfileVersion 2 or 3 and a packages object.",
  INVALID_YAML: "Invalid or unsupported YAML. Use simple mappings and sequences without tags or aliases.",
  YAML_TOO_LARGE: "YAML exceeds the 512 KiB limit.",
  INVALID_TOML: "Invalid or unsupported TOML.",
  INVALID_JSON: "Invalid JSON or JSONC.",
  DUPLICATE_KEY: "Tool list contains duplicate JSON object keys. Export an unambiguous response.",
  UNSAFE_NUMBER: "Tool list contains a non-finite number or an integer outside the safe range.",
  INVALID_TOOL_LIST: "Expected a tools/list result or response with a tools array.",
  INVALID_TOOL: "Invalid tool entry. Check the name, schemas, annotations and header mappings.",
  TOOL_LIST_PAGE: "More pages may exist. Supply the complete tools/list result without a next cursor.",
  TOOL_LIST_LIMIT: "Tool count exceeds the 10,000 entry limit.",
  AMBIGUOUS_TOOLS: "Comparison requires unique tool names within each list.",
  INVALID_CONFIG: "Expected a configuration object.",
  NOT_FOUND: "Local file or directory not found.",
  PERMISSION_DENIED: "Permission denied. Check local read access.",
  READ_FAILED: "Could not read the local input."
};
function inputFailure(code) {
  return Object.assign(new Error(), { code });
}
function inputError(code) {
  throw inputFailure(code);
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
  const full = path3.resolve(target);
  if (/^[\\/]{2}/.test(full)) inputError("UNSAFE_PATH");
  return full;
}
function assertSafeChain(full, expectDir = false) {
  const root = path3.parse(full).root;
  const parts = full.slice(root.length).split(path3.sep).filter(Boolean);
  let current = root;
  for (let idx = 0; idx < parts.length - 1; idx++) {
    current = path3.join(current, parts[idx]);
    if (process.platform === "darwin" && idx === 0 && ["tmp", "var", "etc"].includes(parts[0])) continue;
    if (fs.lstatSync(current).isSymbolicLink()) inputError("SYMLINK");
  }
  const st = fs.lstatSync(full);
  if (st.isSymbolicLink()) inputError("SYMLINK");
  if (expectDir ? !st.isDirectory() : !st.isFile()) inputError(expectDir ? "NOT_DIRECTORY" : "NOT_FILE");
}
function boundedEntries(dir, remaining) {
  assertSafeChain(dir, true);
  const entries = [];
  const handle = fs.opendirSync(dir);
  try {
    for (let entry = handle.readSync(); entry; entry = handle.readSync()) {
      if (entries.length >= remaining) inputError("DISCOVERY_LIMIT");
      entries.push(entry);
    }
  } finally {
    handle.closeSync();
  }
  return entries.sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
}
function expandDirectory(input, onError, lines) {
  const dir = resolveLocalPath(input.file);
  lines?.relative(dir);
  const found = [];
  const { source, origin, layout } = input;
  if (input.directory === "continue") {
    let walk2 = function(root, depth) {
      const entries = boundedEntries(root, remaining);
      remaining -= entries.length;
      for (const entry of entries) {
        if (entry.name.startsWith(".") && entry.name !== ".mcp.json" || skippedWalkDirs.has(entry.name)) continue;
        const file = path3.join(root, entry.name);
        if (entry.isSymbolicLink()) {
          onError(inputFailure("SYMLINK"));
        } else if (entry.isDirectory()) {
          if (depth >= MAX_WALK_DEPTH) inputError("DISCOVERY_LIMIT");
          try {
            walk2(file, depth + 1);
          } catch (error) {
            const code = errorCode(error);
            if (code === "DISCOVERY_LIMIT") throw error;
            onError(code === "ENOENT" || code === "ENOTDIR" ? inputFailure("NOT_FOUND") : error);
          }
        } else if (/\.(json|ya?ml)$/.test(entry.name)) {
          found.push({
            source: source + " #" + (found.length + 1),
            origin,
            file,
            layout: entry.name.endsWith(".json") ? layout : "mcpServers[]"
          });
        }
      }
    };
    var walk = walk2;
    let remaining = MAX_DISCOVERY_ENTRIES;
    walk2(dir, 0);
    return found;
  }
  for (const { name } of boundedEntries(dir, MAX_DISCOVERY_ENTRIES)) {
    if (input.directory === "exports") {
      const id = /^([a-z0-9-]+)\.(jsonc?|ya?ml|toml)$/.exec(name);
      const profile = id && exportProfiles.get(id[1]);
      if (!profile) continue;
      found.push({
        source: profile.name + " " + origin.scope + " export (" + id[2] + ")",
        origin: { client: profile.name, scope: origin.scope },
        layout: profile.layout,
        allowImport: true,
        file: path3.join(dir, name)
      });
      continue;
    }
    let file;
    if (input.directory === "studio" && /^AndroidStudio(?:Preview)?[0-9]{4}\.[0-9]{1,2}(?:\.[0-9]{1,2})?$/.test(name))
      file = path3.join(dir, name, "mcp.json");
    else if (input.directory === "vscode" && vscodeProfile.test(name))
      file = path3.join(dir, name, "mcp.json");
    else if (input.directory === "archon" && /^[^.].*\.json$/.test(name))
      file = path3.join(dir, name);
    else if (input.directory === "qwenpaw" && /^[^.\\/:][^\\/:]*\.ya?ml$/i.test(name))
      file = path3.join(dir, name);
    else if (input.directory === "openakita" && /^[^.][^\\/:]*$/.test(name))
      file = path3.join(dir, name, "SERVER_METADATA.json");
    else continue;
    found.push({ source: source + " #" + (found.length + 1), file, origin, layout });
  }
  return found;
}
function qwenPawDirectory(defaultRoot, home, override) {
  let root = defaultRoot;
  if (override) {
    root = /^~(?:[\\/]|$)/.test(override) ? path3.join(resolveLocalPath(home), override.slice(2)) : override;
  } else {
    const legacy = path3.join(resolveLocalPath(home), ".copaw");
    try {
      assertSafeChain(legacy, true);
      root = legacy;
    } catch (error) {
      if (errorCode(error) !== "ENOENT") throw error;
    }
  }
  return path3.join(resolveLocalPath(root), ...qwenPawCards);
}
function automaticInputs(platform, home, cwd, env, onError) {
  return candidates(platform, home, cwd, env).flatMap((input) => {
    if (!input.directory) return [input];
    try {
      if (input.directory === "qwenpaw")
        input.file = qwenPawDirectory(input.file, home, env.QWENPAW_WORKING_DIR);
      return expandDirectory(input, (error) => onError(reportError(input.source, error)));
    } catch (error) {
      if (!["ENOENT", "ENOTDIR"].includes(errorCode(error))) onError(reportError(input.source, error));
      return [];
    }
  });
}
function repositoryLines(root) {
  const full = resolveLocalPath(root);
  assertSafeChain(full, true);
  if (path3.parse(full).root === full) inputError("OUTSIDE_REPOSITORY");
  return new SourceLines(full);
}
function openLocal(full) {
  assertSafeChain(full);
  return fs.openSync(
    full,
    fs.constants.O_RDONLY | (fs.constants.O_NONBLOCK || 0) | (fs.constants.O_NOFOLLOW || 0)
  );
}
function readText(full, yaml = false, strict = false) {
  const fd = openLocal(full);
  try {
    const stat = fs.fstatSync(fd);
    if (!stat.isFile()) inputError("NOT_FILE");
    if (yaml && stat.size > 512 * 1024) inputError("YAML_TOO_LARGE");
    if (stat.size > MAX_BYTES) inputError("TOO_LARGE");
    const buf = Buffer.alloc(stat.size + 1);
    let bytes = 0;
    while (bytes < buf.length) {
      const n = fs.readSync(fd, buf, bytes, buf.length - bytes, null);
      if (!n) break;
      bytes += n;
    }
    if (bytes !== stat.size) inputError("CHANGED");
    if (strict) {
      try {
        return new TextDecoder("utf-8", { fatal: true }).decode(buf.subarray(0, bytes));
      } catch {
        inputError("INVALID_JSON");
      }
    }
    return buf.toString("utf8", 0, bytes);
  } finally {
    fs.closeSync(fd);
  }
}
function readLocalJson(file, lines, mode) {
  const full = resolveLocalPath(file);
  const mark = mode ? lines?.marker(full) : void 0;
  if (!mode) lines?.relative(full);
  const strict = mode === "tools";
  const text = readText(full, false, strict).replace(/^\uFEFF/, "");
  const doc = JSON.parse(text);
  if (mark || strict) indexJson(text, doc, mark, strict);
  return doc;
}
var noSettings = /* @__PURE__ */ Symbol("no settings");
function readLocal(full, lines, blankAsNoSettings = false) {
  const yaml = /\.ya?ml$/i.test(full);
  const isToml = /\.toml$/i.test(full);
  const mark = lines?.marker(full, isToml);
  const text = readText(full, yaml);
  if (blankAsNoSettings && !text.trim()) return noSettings;
  if (yaml) {
    try {
      return parseYaml(text, mark);
    } catch {
      inputError("INVALID_YAML");
    }
  }
  if (!isToml) return parseJsonConfig(text, mark);
  const toml = text.replace(/^\uFEFF/, "");
  let doc;
  try {
    doc = parse2(toml, { maxDepth: 64, unsafeKeyBehaviour: "throw" });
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
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch (error) {
      onError(error);
      return;
    }
    const names2 = new Set(entries.map((e) => e.name.toLowerCase()));
    const inputs = Object.values(projectInputs(dir, path3.join));
    if (names2.has(".mcp-security-audit")) inputs.push(exportsDirectory(dir, "project", path3.join));
    for (const { input, parts } of projects) {
      if (names2.has(parts[0].toLowerCase())) inputs.push({ ...input, file: path3.join(dir, ...parts) });
    }
    function discoveryError(error) {
      const code = errorCode(error);
      if (code !== "ENOENT" && code !== "ENOTDIR" && (code !== "SYMLINK" || comparing)) onError(error);
    }
    function collect(input) {
      try {
        if (input.directory) {
          for (const child of expandDirectory(input, discoveryError, lines)) collect(child);
        } else {
          assertSafeChain(input.file);
          found.push(input);
        }
      } catch (error) {
        discoveryError(error);
      }
    }
    inputs.forEach(collect);
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (entry.isSymbolicLink() || !entry.isDirectory()) continue;
      if (entry.name.toLowerCase() === "clients" && path3.basename(dir).toLowerCase() === ".mcp-security-audit") continue;
      if (entry.name.toLowerCase() === "mcpservers" && path3.basename(dir).toLowerCase() === ".continue") continue;
      if (skippedWalkDirs.has(entry.name)) continue;
      if (depth === MAX_WALK_DEPTH) {
        limits.add("DEPTH_LIMIT");
        break;
      }
      if (visited >= MAX_WALK_DIRS) {
        limits.add("DIRECTORY_LIMIT");
        break;
      }
      const child = path3.join(dir, entry.name);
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
import path4 from "node:path";

// scanner/src/packages.ts
var retiredNpm = [
  "@modelcontextprotocol/server-github",
  "@modelcontextprotocol/server-slack",
  "@modelcontextprotocol/server-postgres",
  "@modelcontextprotocol/server-puppeteer",
  "@stripe/mcp"
];
var retiredPyPI = ["mcp-server-sqlite"];
var retired = /* @__PURE__ */ new Set([...retiredNpm, ...retiredPyPI]);
var direct = /* @__PURE__ */ new Set([
  "@modelcontextprotocol/server-github",
  "@modelcontextprotocol/server-slack",
  "@stripe/mcp",
  "mcp-remote",
  "supergateway",
  "@sentry/mcp-server",
  "@supabase/mcp-server-supabase"
]);
var notionServer = "@notionhq/notion-mcp-server";
var notionHeaders = "OPENAPI_MCP_HEADERS";
var npmPackages = [
  ...retiredNpm,
  ...direct,
  notionServer,
  "@modelcontextprotocol/server-filesystem",
  "@modelcontextprotocol/server-memory",
  "@playwright/mcp",
  "firecrawl-mcp",
  "@upstash/context7-mcp"
];
var pythonPackages = [...retiredPyPI, "mcp-server-git", "mcp-server-fetch"];
var known = new Map([
  ...npmPackages.map((name) => [name, "npm"]),
  ...pythonPackages.map((name) => [name, "PyPI"])
]);
var binaries = /* @__PURE__ */ new Map([
  ["mcp-server-github", "@modelcontextprotocol/server-github"],
  ["mcp-server-slack", "@modelcontextprotocol/server-slack"],
  ["mcp-server-postgres", "@modelcontextprotocol/server-postgres"],
  ["mcp-server-puppeteer", "@modelcontextprotocol/server-puppeteer"],
  ["mcp-server-playwright", "@playwright/mcp"],
  ["notion-mcp-server", notionServer],
  ["mcp-server-filesystem", "@modelcontextprotocol/server-filesystem"],
  ["mcp-server-memory", "@modelcontextprotocol/server-memory"],
  ["mcp-server-supabase", "@supabase/mcp-server-supabase"],
  ["sentry-mcp", "@sentry/mcp-server"],
  ["context7-mcp", "@upstash/context7-mcp"]
]);

// scanner/src/container.ts
var containerNetworkVariables = /* @__PURE__ */ new Set([...tlsVariables, "NO_PROXY", "no_proxy"]);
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
  "--health-cmd",
  "--health-interval",
  "--health-retries",
  "--health-timeout",
  "--health-start-period",
  "--cpuset-cpus",
  "--cpuset-mems",
  "--cpu-period",
  "--cpu-quota",
  "--cidfile",
  "--cgroup-parent",
  "--memory-reservation",
  "--memory-swappiness",
  "--oom-score-adj",
  "--dns-search",
  "--dns-option",
  "--ip",
  "--ip6",
  "--mac-address",
  "--expose",
  "--sysctl",
  "--storage-opt",
  "--device-cgroup-rule",
  "--label-file",
  "-l",
  "--network-alias",
  "--volumes-from",
  "--stop-signal",
  "--stop-timeout"
]);
var dockerGlobalValues = /* @__PURE__ */ new Set([
  "--config",
  "--context",
  "-c",
  "--host",
  "-H",
  "--log-level",
  "-l",
  "--tlscacert",
  "--tlscert",
  "--tlskey"
]);
var podmanGlobalValues = /* @__PURE__ */ new Set(["--connection", "-c", "--url", "--identity", "--log-level", "--root", "--runroot"]);
var dockerSwitches = /* @__PURE__ */ new Set(["--debug", "-D", "--tls", "--tlsverify"]);
var podmanSwitches = /* @__PURE__ */ new Set(["--remote", "-r"]);
function runStart(runner, args, start) {
  const docker = runner === "docker";
  const values = docker ? dockerGlobalValues : podmanGlobalValues;
  const switches = docker ? dockerSwitches : podmanSwitches;
  let i = start;
  while (args[i]?.startsWith("-")) {
    const flag = args[i++];
    const eq = flag.indexOf("=");
    const key = eq < 0 ? flag : flag.slice(0, eq);
    if (values.has(key)) {
      if (eq < 0) i++;
    } else if (!switches.has(key)) return;
  }
  if (args[i] === "container") i++;
  if (args[i] === "run") return i + 1;
}
function* mountFields(spec) {
  let start = 0;
  while (start < spec.length) {
    if (spec[start] === '"') {
      let i = start + 1;
      for (; i < spec.length; i++) {
        if (spec[i] !== '"') continue;
        if (spec[i + 1] !== '"') break;
        i++;
      }
      if (i === spec.length || i + 1 < spec.length && spec[i + 1] !== ",") return;
      yield spec.slice(start + 1, i).replaceAll('""', '"');
      start = i + 2;
    } else {
      const comma = spec.indexOf(",", start);
      yield spec.slice(start, comma < 0 ? void 0 : comma);
      if (comma < 0) return;
      start = comma + 1;
    }
  }
}
function longMount(runner, spec) {
  const docker = runner === "docker";
  let bind = !docker, source = "", readOnly = false;
  for (const field of mountFields(spec.trim())) {
    const eq = field.indexOf("=");
    const key = (eq < 0 ? field : field.slice(0, eq)).trim().toLowerCase();
    const value = eq < 0 ? "" : field.slice(eq + 1).trim();
    if (key === "type") bind = value.toLowerCase() === "bind";
    else if (key === "src" || key === "source") source = value;
    else if (key === "readonly" || key === "ro")
      readOnly = eq < 0 || value.toLowerCase() === "true" || docker && /^(?:1|t)$/i.test(value);
    else if (!docker && key === "rw") readOnly = value.toLowerCase() === "false";
  }
  return bind ? { source, readOnly } : void 0;
}
function volumeMount(spec, syntax) {
  let separator = spec.indexOf(":");
  if (separator >= 0 && pathPrefixColon(spec.slice(0, separator), spec.slice(separator + 1), syntax))
    separator = spec.indexOf(":", separator + 1);
  if (separator < 0) return;
  const mode = spec.lastIndexOf(":");
  const readOnly = mode > separator && /(?:^|,)ro(?:,|$)/.test(spec.slice(mode + 1));
  return { source: spec.slice(0, separator), readOnly };
}
function containerAccess(runner, key, value, syntax) {
  const enabled = /^(?:true|1|t)$/i.test(value);
  if (key === "--pid" && value.toLowerCase() === "host") return { kind: "host-pid" };
  if (key === "--ipc" && value.toLowerCase() === "host") return { kind: "host-ipc" };
  if ((key === "--net" || key === "--network") && value.toLowerCase() === "host") return { kind: "host-network" };
  if (key === "--cap-add") return { kind: "cap", value: value.toUpperCase().replace(/^CAP_/, "") };
  if (key === "--security-opt" && ["seccomp=unconfined", "apparmor=unconfined", "label=disable"].includes(value))
    return { kind: "profile", value };
  if (key === "--device" && value.trim()) return { kind: "device", value };
  if (key === "--env-file" && value.trim()) return { kind: "env-file", value };
  if (runner === "podman" && (key === "--env-host" && enabled || (key === "-e" || key === "--env") && value === "*")) return { kind: "host-env" };
  if (key === "--mount" || key === "--volume" || key === "-v") {
    const mount = key === "--mount" ? longMount(runner, value) : volumeMount(value, syntax);
    if (mount?.source) {
      const { source } = mount;
      const host = /[\\/](?:docker|podman)\.sock$/i.test(source) ? "socket" : source === "." || source === ".." || /[\\/]/.test(source) ? "path" : void 0;
      return { kind: "mount", ...mount, host };
    }
  }
}
var enabledBooleans = /* @__PURE__ */ new Set(["1", "t", "T", "true", "True", "TRUE"]);
var disabledBooleans = /* @__PURE__ */ new Set(["0", "f", "F", "false", "False", "FALSE"]);
function parseContainerLaunch(runner, args, start, { onAssignment, syntax }) {
  const first = runStart(runner, args, start);
  if (first === void 0) {
    return { name: runner, runner, floating: false, offset: start };
  }
  const containerOptions = [];
  let privileged;
  const containerEnv = /* @__PURE__ */ new Map();
  let i = first;
  for (; i < args.length; i++) {
    const a = args[i];
    if (a === "--") {
      i++;
      break;
    }
    if (!a.startsWith("-")) break;
    const index = i;
    const eq = a.indexOf("=");
    const attached = (a.startsWith("-v") || a.startsWith("-e")) && a.length > 2 && eq !== 2;
    const key = attached ? a.slice(0, 2) : eq === -1 ? a : a.slice(0, eq);
    let value = "";
    if (attached) value = a.slice(2);
    else if (eq !== -1) value = a.slice(eq + 1);
    else if (key === "--privileged" || key === "--env-host") value = "true";
    else if (containerValueFlags.has(key)) value = args[++i] ?? "";
    if (key === "-e" || key === "--env") {
      const equal = value.indexOf("=");
      if (equal < 0) containerEnv.delete(value);
      else {
        const name = value.slice(0, equal);
        const raw = value.slice(equal + 1);
        onAssignment(name, raw, i);
        if (containerNetworkVariables.has(name)) containerEnv.set(name, { index: i, value: raw });
      }
    }
    if (key === "--privileged") {
      if (enabledBooleans.has(value)) privileged = { position: containerOptions.length, index };
      else if (disabledBooleans.has(value)) privileged = void 0;
      continue;
    }
    const access = containerAccess(runner, key, value, syntax);
    if (access) containerOptions.push({ ...access, index, valueIndex: i });
  }
  if (privileged) {
    const { position, index } = privileged;
    containerOptions.splice(position, 0, { kind: "privileged", index, valueIndex: index });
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
    containerOptions,
    containerEnv
  };
}

// scanner/src/launch.ts
var basename = (s) => path4.win32.basename(s).replace(/\.(cmd|exe|bat|ps1)$/i, "");
var exact = /^v?\d+\.\d+\.\d+(?:-[\w.-]+)?(?:\+[\w.-]+)?$/;
function specOf(text) {
  const clean = text.replace(/^(?:npm|jsr):/, "");
  const m = /^((?:@[\w.-]+\/)?[\w./-]+?)(?:(?:@|==)([^<>=~!^]+)|[<>=~!^].*)?$/.exec(clean);
  return { name: m?.[1] || "", version: m?.[2] || "" };
}
function pythonSpec(text, index, uvShorthand) {
  const request = uvShorthand ? text.replace(/^([a-zA-Z0-9_.-]+)@/, "$1==") : text;
  const m = /^([a-zA-Z0-9_.-]+)(?:==([^=]+)|[<>=~!].*)?$/.exec(request);
  if (!m) return null;
  const name = m[1].toLowerCase().replace(/[-_.]+/g, "-");
  return { ecosystem: "PyPI", index, name, version: m[2] || "" };
}
var npmRequest = /^((?:@[\w.-]+\/)?[\w.-]+)(?:@(.*))?$/;
function npmSpec(text, index, aliases) {
  const request = npmRequest.exec(text);
  if (!request) return null;
  const [, name, version = ""] = request;
  if (!version.startsWith("npm:")) return { ecosystem: "npm", index, name, version };
  const target = aliases && npmRequest.exec(version.slice(4));
  if (!target || /^[._]/.test(name) || /^[._]/.test(target[1]) || /[@:/\\#?]/.test(target[2] ?? "")) return null;
  return {
    ecosystem: "npm",
    index,
    alias: name === target[1] ? void 0 : name,
    name: target[1],
    version: target[2] || ""
  };
}
function pinnedGitSource(source, uv) {
  if (!/^git\+(?:https|ssh):\/\//.test(source) || /[\s\\?]/.test(source)) return false;
  try {
    const url = new URL(source.slice(4));
    if (!url.hostname || url.pathname.length < 2) return false;
    if (uv) return !url.hash && /^[^@]+[^/@]@[a-f\d]{40}$/i.test(url.pathname);
    return /^#[a-f\d]{40}$/i.test(url.hash);
  } catch {
    return false;
  }
}
var pythonBin = /^(?:python(?:\d+(?:\.\d+)?)?|py)$/;
function recognizedPackage(spec) {
  return known.get(spec.name) === spec.ecosystem;
}
function requestedName({ name, packages }) {
  return packages ? packages.find(recognizedPackage)?.name ?? "" : name;
}
function serverName(launch2, args) {
  if (!launch2.packages || launch2.targetIndex === launch2.offset - 1) return requestedName(launch2);
  const binary2 = args[launch2.offset - 1];
  const name = binaries.get(binary2) ?? binary2;
  return launch2.packages.some((pkg) => pkg.name === name && recognizedPackage(pkg)) ? name : "";
}
function runsPythonTool(launch2, args, name) {
  if (launch2.name !== name) return false;
  if (launch2.packages) {
    return launch2.packages.some((pkg) => pkg.ecosystem === "PyPI" && pkg.name === name) && (launch2.targetIndex === launch2.offset - 1 || args[launch2.offset - 1] === name);
  }
  return launch2.runner === name || launch2.runner === "uv" || pythonBin.test(launch2.runner);
}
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
function proxyFlag(flag) {
  const normalized = flag.replaceAll("_", "-");
  if (normalized === "--use-env-proxy") return true;
  if (normalized === "--no-use-env-proxy") return false;
}
function nodeOptionsProxy(options) {
  if (!options.includes("proxy")) return;
  let enabled;
  let quoted = false, skip = false, word = "";
  for (let i = 0; i <= options.length; i++) {
    const c = options[i];
    if (quoted && c === "\\") word += options[++i] ?? "";
    else if (c === '"') quoted = !quoted;
    else if (i === options.length || c === " " && !quoted) {
      if (!word) continue;
      if (!skip) enabled = proxyFlag(word) ?? enabled;
      skip = !skip && nodeValueFlags.has(word);
      word = "";
    } else word += c;
  }
  return quoted ? void 0 : enabled;
}
var bunValueFlags = /* @__PURE__ */ new Set([
  "--cwd",
  "--env-file",
  "--config",
  "-c",
  "--preload",
  "--require",
  "--import",
  "-r",
  "--title"
]);
var bunSwitches = /* @__PURE__ */ new Set(["--smol", "--silent", "--watch", "--hot", "--bun", "--no-env-file", "--if-present"]);
var denoValueFlags = /* @__PURE__ */ new Set([
  "--config",
  "-c",
  "--import-map",
  "--lock",
  "--cert",
  "--location"
]);
var npmExecValueFlags = /* @__PURE__ */ new Set(["--loglevel", "--userconfig", "--workspace", "-w"]);
var uvToolValueFlags = /* @__PURE__ */ new Set(["--index", "--default-index", "--cache-dir", "-w", "-p"]);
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
  const bun = runner === "bun";
  let bunRun = false;
  if (uv) i++;
  const python = pythonBin.test(runner);
  while (i < args.length) {
    const flag = args[i];
    if (bun && !bunRun && flag === "run") {
      bunRun = true;
      i++;
      continue;
    }
    if (flag === "--") {
      i++;
      break;
    }
    if (!flag.startsWith("-")) break;
    if ((python || uv) && (flag === "-m" || uv && flag === "--module")) {
      const module = (args[i + 1] || "").replaceAll("_", "-");
      return { ...base, name: module, offset: i + 2 };
    }
    if (python && flag.startsWith("-c") || (node || bun) && /^(?:-e|-p|--eval|--print)(?:=|$)/.test(flag)) {
      const joined = python ? flag.length > 2 : flag.includes("=");
      const codeIndex = joined ? i : i + 1;
      const code = joined ? flag.slice(python ? 2 : flag.indexOf("=") + 1) : args[codeIndex];
      return { ...base, inlineIndex: code?.trim() ? i : void 0, offset: codeIndex + 1 };
    }
    if (bun) {
      const key = flag.split("=", 1)[0];
      if (bunValueFlags.has(key)) {
        if (flag === key) i++;
      } else if (!bunSwitches.has(key)) return base;
    }
    if (node) {
      const enabled = proxyFlag(flag);
      if (enabled !== void 0) base.proxyFlag = { enabled, index: i };
    }
    if (node && nodeValueFlags.has(flag)) i++;
    if (python && (flag === "-W" || flag === "-X")) i++;
    if (uv && uvValueFlags.has(flag)) i++;
    i++;
  }
  if (uv && pythonBin.test(basename(args[i] || "").toLowerCase()))
    return scriptLaunch("python", args, i + 1);
  const entry = args[i] || "";
  if (bun && !/^(?:[a-z]:[\\/]|[\\/]|\.{1,2}[\\/])/i.test(entry) && (bunRun || !/\.(?:[cm]?[jt]s|[jt]sx)$/.test(entry))) return base;
  const name = node ? nodePackage(entry) : uv ? basename(entry) : "";
  return { ...base, name: name || runner, scriptIndex: i, targetIndex: i, offset: i + 1 };
}
function unwrapEnv(command2, args, configured, host, onAssignment) {
  const context = { command: command2, start: 0, env: configured, host, positions: /* @__PURE__ */ new Map(), commands: [] };
  if (basename(command2) !== "env") return context;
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
        context.unset?.clear();
        context.reset = i - 1;
        if (flag === "-") break;
      } else if (flag === "-u" || flag === "--unset" || /^(-u.|--unset=)/.test(flag)) {
        const key = flag === "-u" || flag === "--unset" ? args[i++] : flag.replace(/^(-u|--unset=)/, "");
        if (!key) break;
        context.env[key] = "";
        context.unset ??= /* @__PURE__ */ new Set();
        context.unset.add(key);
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
      onAssignment(key, context.env[key], i);
      context.unset?.delete(key);
      context.positions.set(key, i++);
    }
    if (!args[i]) return { ...context, unresolved: context.start - 1 };
    context.commands.push(i);
    context.command = args[i];
    context.start = i + 1;
  }
  return context;
}
function launch(command2, args, start, options) {
  let bin = basename(command2);
  if (bin.toLowerCase() === "cmd" && args[start]?.toLowerCase() === "/c" && args[start + 1]) {
    const nextBin = basename(args[start + 1]).toLowerCase();
    if (launchers.has(nextBin)) {
      bin = basename(args[start + 1]);
      start += 2;
    }
  }
  const runner = bin.toLowerCase();
  if (runner === "node" || pythonBin.test(runner) || runner === "uv" && args[start] === "run" || runner === "bun" && args[start] !== "x")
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
    return parseContainerLaunch(runner, args, start, options);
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
    let scopedWrite = false, denyWrite = false;
    while (i2 < args.length && args[i2].startsWith("-")) {
      const flag = args[i2++];
      if (flag === "--") break;
      if (flag === "-A" || flag === "--allow-all") denoAllIndex = i2 - 1;
      if (flag === "--allow-write" || flag === "-W") denoWriteIndex = i2 - 1;
      if (/^(?:-W|--allow-write)=.+/.test(flag)) scopedWrite = true;
      if (flag === "--deny-write" || flag.startsWith("--deny-write=")) denyWrite = true;
      if (denoValueFlags.has(flag)) i2++;
    }
    const target = args[i2] || "";
    const spec = target.startsWith("npm:") ? npmSpec(target.slice(4), i2, false) : null;
    const dynamicDeno = /^(?:npm|jsr):/.test(target) || /^https?:\/\//i.test(target);
    const parsed2 = dynamicDeno && !/^https?:\/\//i.test(target) ? specOf(target) : { name: "", version: "" };
    const floating2 = /^https?:\/\//i.test(target) ? !/@v?\d+\.\d+\.\d+/i.test(target) : dynamicDeno && !exact.test(parsed2.version);
    return {
      name: parsed2.name || "deno",
      runner,
      version: parsed2.version,
      floating: floating2,
      offset: i2 + 1,
      denoWrites: !denyWrite && (scopedWrite || denoWriteIndex !== void 0 || denoAllIndex !== void 0),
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
  const npmExec = runner === "npm" && (args[start] === "exec" || args[start] === "x");
  const npmLauncher = runner === "npx" || npmExec;
  const pnpmDlx = runner === "pnpm" && args[start] === "dlx";
  const yarnDlx = runner === "yarn" && args[start] === "dlx";
  const bunX = runner === "bun" && args[start] === "x";
  const npm = npmLauncher || runner === "pnpx" || runner === "bunx" || pnpmDlx || yarnDlx || bunX;
  if (!python && !npm) {
    const name = known.has(command2) ? command2 : binaries.get(bin) || bin;
    return { name, runner, floating: false, offset: start };
  }
  if (uvTool) start += 2;
  if (npmExec || pnpmDlx || yarnDlx || bunX || pipxRun) start++;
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
    if (npmLauncher && (k === "-c" || k === "--call")) {
      shellCommand = val();
      shellIndex = i;
    } else if (uv && uvToolValueFlags.has(k) || npmLauncher && npmExecValueFlags.has(k)) val();
    else if (k === "-p" && npmExec) continue;
    else if (["--from", "--package", "-p", "--spec"].includes(k)) {
      const value = val();
      const request = k === "--from" && uv || k === "--spec" && pipxRun || k === "--package" && npm || k === "-p" && (runner === "npx" || yarnDlx || bunX || runner === "bunx");
      specs.push({ text: value, index: i, request });
    } else if (python && ["--version", "-V", "--help", "-h"].includes(k)) {
      return { runner, name: "", packages: [], floating: false, offset: args.length, launcherOnly: true };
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
  const packages = [];
  const parsed = source.map(({ text, index, request }) => {
    const git = npmLauncher && text.includes("@git+") ? npmRequest.exec(text)?.[2] ?? text : text;
    if (git.startsWith("git+")) {
      const pinned = request && (npmLauncher || uv && specs.length > 0) && pinnedGitSource(git, uv);
      return { name: "", version: "", index, recognized: false, pinned };
    }
    const spec = request && (python ? pythonSpec(text, index, uv && !specs.length) : npmSpec(text, index, npmLauncher));
    if (!spec) {
      const fallback = text.includes("@npm:") ? { name: "", version: "" } : specOf(text);
      return { ...fallback, index, recognized: false, pinned: exact.test(fallback.version) };
    }
    packages.push(spec);
    return {
      name: spec.name,
      version: spec.version,
      index,
      recognized: recognizedPackage(spec),
      pinned: exact.test(spec.version)
    };
  });
  const selected = parsed.find((p) => p.recognized) ?? parsed[0];
  const floating = parsed.find((p) => !p.pinned);
  return {
    name: selected?.name ?? "",
    packages,
    runner,
    version: selected?.version,
    targetIndex: selected?.index,
    floating: Boolean(floating),
    floatingIndex: floating?.index,
    offset: i + 1,
    shellCommand,
    shellIndex
  };
}

// scanner/src/inventory.ts
function transportOf(server, client2) {
  const remote = server.url?.trim() || server.serverUrl?.trim() || server.httpUrl?.trim();
  if (server.command?.trim()) return remote ? "unknown" : "stdio";
  if (server.type === "sse") return "sse";
  if (client2 === "Codex" || server.httpUrl?.trim() || server.type === "http" || server.type === "streamable-http")
    return "http";
  return "remote";
}
function declaredEnabled({ enabled, disabled }) {
  if (disabled === void 0) return typeof enabled === "boolean" ? enabled : null;
  if (typeof disabled !== "boolean" || enabled !== void 0 && enabled !== !disabled) return null;
  return !disabled;
}
function inventoryEntry(server, launch2, location, origin, findingCount, toolPolicy2) {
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
    findingCount,
    ...toolPolicy2 && { toolPolicy: toolPolicy2 }
  };
}

// scanner/src/approvals.ts
var modes = /* @__PURE__ */ new Set(["approve", "prompt", "auto", "writes"]);
var invalidMode = (value) => value !== void 0 && (typeof value !== "string" || !modes.has(value));
function confirmation(mode, source) {
  if (mode === "approve") return source;
  return mode === "prompt" ? "PROMPT" : "CLIENT_POLICY";
}
function toolPolicy(raw, client2) {
  if (!isMap2(raw) || client2 !== "Codex" && client2 !== "Gemini CLI" && client2 !== "Qwen Code" && client2 !== "Kiro" && client2 !== "Roo Code") return;
  let invalid2 = false;
  function names2(values, signatures = false) {
    const result = /* @__PURE__ */ new Map();
    if (!Array.isArray(values)) {
      if (values !== void 0) invalid2 = true;
      return result;
    }
    values.forEach((value, index) => {
      if (typeof value !== "string" || !value.trim()) {
        invalid2 = true;
        return;
      }
      const name = signatures ? value.split("(", 1)[0] : value;
      if (!name.trim()) invalid2 = true;
      else if (!result.has(name)) result.set(name, index);
    });
    return result;
  }
  const codex = client2 === "Codex";
  const list = client2 === "Kiro" ? "autoApprove" : client2 === "Roo Code" ? "alwaysAllow" : void 0;
  const allowField = codex ? "enabled_tools" : "includeTools";
  const denyField = codex ? "disabled_tools" : list ? "disabledTools" : "excludeTools";
  const allowed = list || raw[allowField] === void 0 ? void 0 : names2(raw[allowField], !codex);
  const denied = names2(raw[denyField]);
  const named = new Set(allowed?.keys());
  for (const name of denied.keys()) {
    named.add(name);
    allowed?.delete(name);
  }
  const overrides = /* @__PURE__ */ new Map();
  let fallback = "CLIENT_POLICY";
  let declared = allowed !== void 0 || raw[denyField] !== void 0;
  if (list) {
    declared ||= raw[list] !== void 0;
    for (const [name, member] of names2(raw[list])) {
      const source = { field: "." + list, member };
      if (name === "*") fallback = source;
      else overrides.set(name, source);
    }
  } else if (codex) {
    declared ||= raw.default_tools_approval_mode !== void 0 || raw.tools !== void 0;
    if (invalidMode(raw.default_tools_approval_mode)) invalid2 = true;
    fallback = confirmation(raw.default_tools_approval_mode, { field: ".default_tools_approval_mode" });
    if (raw.tools !== void 0 && !isMap2(raw.tools)) invalid2 = true;
    if (isMap2(raw.tools)) {
      let ordinal = 0;
      for (const [name, spec] of Object.entries(raw.tools)) {
        ordinal++;
        if (!name.trim() || !isMap2(spec) || invalidMode(spec.approval_mode)) {
          invalid2 = true;
          continue;
        }
        named.add(name);
        if (spec.approval_mode !== void 0)
          overrides.set(name, confirmation(spec.approval_mode, { field: ".tools[" + ordinal + "].approval_mode", member: name }));
      }
    }
  } else {
    declared ||= typeof raw.trust === "boolean";
    if (raw.trust === true) fallback = { field: ".trust" };
  }
  const policy = {
    client: client2,
    invalid: invalid2,
    approved: /* @__PURE__ */ new Map(),
    decision: (name) => (allowed ? !allowed.has(name) : denied.has(name)) ? "BLOCKED" : overrides.get(name) ?? fallback,
    tools: { restricted: allowed !== void 0, field: "." + (allowed ? allowField : denyField), names: allowed ?? denied }
  };
  if (!allowed && typeof fallback === "object") policy.broad = { ...fallback, except: /* @__PURE__ */ new Set() };
  const counts = { blocked: 0, autoApprove: 0, prompt: 0, clientPolicy: 0 };
  for (const name of overrides.keys()) named.add(name);
  for (const name of named) {
    const decision = policy.decision(name);
    if (decision === "BLOCKED") {
      counts.blocked++;
      policy.broad?.except.add(name);
      continue;
    }
    if (typeof decision === "object") {
      counts.autoApprove++;
      if (!policy.broad) policy.approved.set(name, decision);
    } else {
      if (decision === "PROMPT") counts.prompt++;
      else counts.clientPolicy++;
      policy.broad?.except.add(name);
    }
  }
  if (declared && !invalid2) policy.summary = {
    otherTools: allowed ? "BLOCKED" : typeof fallback === "object" ? "AUTO_APPROVE" : fallback,
    named: counts
  };
  return policy;
}
var destructiveToolName = /(?:^|[_.:/-])(?:run|exec|execute|shell|bash|sh|cmd|powershell|pwsh|write|edit|delete|remove|drop|sql|query|eval|evaluate|unsafe)(?:$|[_.:/-])/i;
function risky(name) {
  const words = name.trim().replace(/([a-z0-9])([A-Z])/g, "$1_$2");
  return words === "*" || destructiveToolName.test(words);
}
var genericApprovalLists = ["autoApprove", "alwaysAllow"];
function approvalMessage(policy) {
  if (policy.client === "Codex") return policy.broad ? "Codex can skip confirmation by default for this server. Set the default approval mode to prompt." : "Codex can skip confirmation for selected tools. Set their approval mode to prompt.";
  const scope = policy.broad ? "this server" : "selected tools";
  if (policy.client === "Roo Code")
    return "Roo Code can skip confirmation for " + scope + " when global MCP auto-approval is enabled. Review alwaysAllow.";
  const action = policy.client === "Kiro" ? "Review autoApprove and remove unnecessary approvals." : "Set trust to false.";
  return policy.client + " can skip confirmation for " + scope + " in a trusted folder. " + action;
}
var readers = ["read_file", "read_text_file", "read_media_file", "read_multiple_files"];
var directoryTools = ["list_directory", "list_directory_with_sizes", "directory_tree", "search_files", "get_file_info"];
var writers = [
  "write_file",
  "append_file",
  "edit_file",
  "move_file",
  "copy_file",
  "create_directory",
  "delete_file",
  "delete_directory"
];
function joinLabels(labels) {
  return labels.length < 2 ? labels[0] : labels.slice(0, -1).join(", ") + " and " + labels.at(-1);
}
function filesystemToolLimits(policy) {
  if (!policy?.summary) return "";
  const blocked = [], prompted = [];
  for (const [label, names2] of [
    ["file reads", readers],
    ["file changes", writers],
    ["directory inspection", directoryTools]
  ]) {
    const visible = names2.map(policy.decision).filter((decision) => decision !== "BLOCKED");
    if (!visible.length) blocked.push(label);
    else if (visible.every((decision) => decision === "PROMPT")) prompted.push(label);
  }
  let message = "";
  if (blocked.length) message += " Client filters block the recognized tools for " + joinLabels(blocked) + ".";
  if (prompted.length) message += " The client requests confirmation for " + joinLabels(prompted) + ".";
  return message;
}
function fileApprovalAdvice(scope, approved) {
  const reads = readers.some(approved);
  const changes = writers.some(approved);
  const metadata = directoryTools.some(approved);
  if (!reads && !changes && !metadata) return "";
  const operations = [];
  if (reads) operations.push("reading file contents");
  if (changes && scope.writable) operations.push("file changes on writable roots");
  if (metadata) operations.push("listing names and metadata");
  let message = operations.length ? " Approval can cover " + joinLabels(operations) + "." : "";
  if (!scope.writable && changes)
    message += " All declared roots are read-only, so this approval alone cannot grant writes there.";
  else if (changes)
    message += " Use --read-only to prevent changes across all roots.";
  if (reads || metadata) message += scope.protected ? " Read-only roots can still disclose data. Narrow the roots to limit disclosure." : " Narrow the roots to limit disclosure.";
  return message;
}
function checkApprovals(server, policy, add, scope, containerAdvice = "") {
  const alerts = [];
  if (policy) {
    if (!policy.broad && !policy.approved.size) return;
    const entries = [...policy.approved];
    const dangerous = entries.find(([name]) => risky(name));
    const source = policy.broad ?? (dangerous ?? entries[0])[1];
    alerts.push({
      dangerous: Boolean(policy.broad || dangerous),
      source,
      message: approvalMessage(policy),
      approved: (name) => policy.broad ? !policy.broad.except.has(name) : policy.approved.has(name)
    });
  } else {
    for (const field of genericApprovalLists) {
      const list = server[field];
      if (!Array.isArray(list)) continue;
      const names2 = list.filter((item) => typeof item === "string" && Boolean(item.trim()));
      if (!names2.length) continue;
      const dangerous = names2.find(risky);
      alerts.push({
        dangerous: Boolean(dangerous),
        source: { field: "." + field, member: list.indexOf(dangerous ?? names2[0]) },
        message: dangerous ? "Automatic approval covers a wildcard or a potentially destructive tool. Require confirmation." : "A tool list bypasses interactive confirmation. Review each entry and remove unnecessary approvals.",
        approved: (name) => names2.includes("*") || names2.includes(name)
      });
    }
  }
  const broadScope = scope?.broad;
  const scoped = broadScope && !policy?.invalid;
  const file = scoped && alerts.find(({ approved }) => readers.some(approved) || broadScope === "write" && writers.some(approved));
  const directory = scoped && !file && alerts.find(({ approved }) => directoryTools.some(approved));
  let scopedApproval;
  for (const alert of alerts) {
    const { source, dangerous } = alert;
    let message = alert.message;
    if (!policy?.invalid) {
      if (alert === file || alert === directory)
        message += scope?.possibleHome ? " Check whether this approval covers an entire user home." : " This approval applies to a broad or sensitive root.";
      if (scope) message += fileApprovalAdvice(scope, alert.approved);
      if (alert === alerts[0]) message += containerAdvice;
      if ((scope || containerAdvice) && declaredEnabled(server) === false)
        message = "This declaration is disabled. Review before enabling it. " + message;
    }
    const riskContext = alert === file ? "BROAD_FILE_APPROVAL" : alert === directory ? "BROAD_DIRECTORY_APPROVAL" : void 0;
    const finding = add(
      dangerous ? "HIGH" : "WARN",
      "AUTO_APPROVE",
      source.field,
      message,
      riskContext ? { riskContext } : void 0,
      source.member
    );
    if (riskContext) scopedApproval = finding;
  }
  return scopedApproval;
}

// scanner/src/baseline.ts
var maxServers = 1e4;
var allExcept = { allExcept: true };
var sorted = (items) => [...new Set(items)].sort();
var digest = (...parts) => createHash("sha256").update(JSON.stringify(parts)).digest("hex");
var isDigest = (value) => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
function newBaseline(scope) {
  return { baselineVersion: 1, scope, salt: randomBytes(16).toString("hex"), servers: [] };
}
function parseBaseline(doc, scope) {
  if (!isMap2(doc) || Object.keys(doc).length !== 4 || doc.baselineVersion !== 1 || doc.scope !== scope || typeof doc.salt !== "string" || !/^[a-f0-9]{32}$/.test(doc.salt) || !Array.isArray(doc.servers))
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
    if (!isMap2(s) || Object.keys(s).length !== 8 || !(s.target === null || isDigest(s.target)) || typeof s.enabled !== "boolean" || typeof s.restricted !== "boolean") inputError("INVALID_BASELINE");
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
function endpoint(value, allowWebSocket = false) {
  try {
    const { protocol, host, pathname } = new URL(value);
    if (host && (protocol === "http:" || protocol === "https:" || allowWebSocket && (protocol === "ws:" || protocol === "wss:"))) return [protocol, host, pathname];
  } catch {
  }
  return null;
}
function identity({ server, launch: launch2, context, network }) {
  const urls = [server.url, server.serverUrl, server.httpUrl].filter((v) => Boolean(v?.trim()));
  if (urls.length) return !server.command && urls.length === 1 ? endpoint(urls[0], true) : null;
  const { runner, packages, scriptIndex, targetIndex, name } = launch2;
  if (context.unresolved !== void 0 || launch2.inlineIndex !== void 0 || launch2.shellCommand !== void 0 || runner === "cmd") return null;
  const args = server.args ?? [];
  const base = ["local", context.command, runner];
  if (launch2.containerOptions) {
    const image = args[targetIndex]?.split("@")[0].replace(/:[^/]*$/, "");
    return image ? [...base, "image", image] : null;
  }
  if (runner === "docker" || runner === "podman") return null;
  if (!network.upstream && serverName(launch2, args) === "mcp-remote") return null;
  const bridge = network.upstream && endpoint(network.upstream.value);
  if (bridge === null) return null;
  if (packages?.length) {
    const requests = sorted(packages.map((p) => p.ecosystem + ":" + p.name));
    const binary2 = targetIndex !== launch2.offset - 1 ? args[launch2.offset - 1] : void 0;
    return [...base, "package", requests, binary2, bridge];
  }
  if (scriptIndex !== void 0) {
    const script = args[scriptIndex];
    if (!script) return null;
    if (/^https?:\/\//i.test(script)) {
      const url = endpoint(script);
      return url && [...base, "remote script", url];
    }
    return network.upstream ? [...base, "script", script, bridge] : [...base, "script", script];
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
function deviceGrants(value) {
  const match = /^(\/[^:]+)(?::\/[^:]+)?(?::([rwm]{1,3}))?$/.exec(value);
  if (!match) return [["device", value]];
  return [...match[2] ?? "rwm"].map((right) => ["device", match[1], right]);
}
var readOnlyGrant = (key, ordinal = 0) => ["read-only", key, ordinal];
function filesystemWrites(access, ancestors, directory, protect) {
  if (typeof access === "string") inputError(access);
  const writable = /* @__PURE__ */ new Map();
  const protectedRoots = /* @__PURE__ */ new Set();
  for (const dir of access.directories) {
    const key = directory(dir, dir.index);
    if (access.writable.has(dir.root)) writable.set(key, []);
    if (access.protectedRoots.has(dir.root)) protectedRoots.add(key);
  }
  const counts = /* @__PURE__ */ new Map();
  for (const key of protectedRoots) {
    protect(key, 0, key);
    const parents = ancestors.get(key);
    const root = parents.find((p) => writable.has(p));
    if (!root) continue;
    writable.get(root).push(key);
    for (const parent of parents) {
      const count = (counts.get(parent) ?? 0) + 1;
      counts.set(parent, count);
      protect(parent, count, key);
      if (parent === root) break;
    }
  }
  return writable;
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
    const { policy } = entry;
    const approvals = [];
    const toolName = (name) => name === "*" ? [name] : name;
    if (policy?.broad) {
      const { field, member, except } = policy.broad;
      const point = locate?.(field, member);
      approvals.push(grant("AUTO_APPROVE", except.size ? allExcept : "*", point));
      for (const name of except) approvals.push(grant("AUTO_APPROVE", toolName(name), point));
    } else if (policy) {
      for (const [name, source] of policy.approved)
        approvals.push(grant("AUTO_APPROVE", toolName(name), locate?.(source.field, source.member)));
    } else {
      for (const field of genericApprovalLists)
        names(server[field]).forEach((name, i) => approvals.push(grant("AUTO_APPROVE", name, locate?.("." + field, i))));
    }
    const codex = origin.client === "Codex";
    const restricted = policy?.tools.restricted ?? false;
    const toolPermission = policy ? codex ? "CODEX_TOOLS" : "MCP_TOOLS" : void 0;
    const tools = [];
    if (policy && toolPermission) {
      const { field, names: names2 } = policy.tools;
      for (const [name, i] of names2) tools.push(grant(toolPermission, name, locate?.(field, i)));
      mark(toolPermission, locate?.(field));
    }
    const forwarded = [];
    if (codex && Array.isArray(raw.env_vars)) {
      raw.env_vars.forEach((value, i) => {
        const variable = typeof value === "string" ? ["local", value] : [value.source, value.name];
        forwarded.push(grant("FORWARDED_ENV", variable, locate?.(".env_vars", i)));
      });
    }
    const roots = [];
    const recordPath = ({ root, parents }, point, mode = "scope") => {
      const key = grant("DIRECTORY", [mode, root], point);
      roots.push(key);
      this.ancestors += parents.length;
      if (this.ancestors > maxAncestors) inputError("COMPARISON_LIMIT");
      ancestors.set(key, parents.map((p) => digest(salt, "DIRECTORY", [mode, p])));
      return key;
    };
    const directory = (value, point, mode) => {
      if (!value) return;
      const dir = directoryPath(value, entry.syntax);
      if (!dir) inputError("COMPARISON_LIMIT");
      return recordPath(dir, point, mode);
    };
    let writable;
    if (entry.filesystem) {
      writable = filesystemWrites(
        entry.filesystem,
        ancestors,
        (dir, i) => recordPath(dir, locate?.(".args", i)),
        (key, n, source) => roots.push(grant("DIRECTORY", readOnlyGrant(key, n), points.get(source)))
      );
    }
    for (const [key, value] of Object.entries(context.env)) {
      if (!scopeEnvKey.test(key)) continue;
      const index = context.positions.get(key);
      const point = index === void 0 ? locate?.(".env", key) : locate?.(".args", index);
      for (const root of splitScopePaths(value, entry.syntax)) directory(root, point);
    }
    const capabilities = [];
    if (entry.network.wildcard !== void 0)
      capabilities.push(grant("CAPABILITY", "wildcard-bind", locate?.(".args", entry.network.wildcard)));
    const writableBinds = [];
    for (const option2 of launch2.containerOptions ?? []) {
      const point = locate?.(".args", option2.valueIndex);
      if (option2.kind === "mount") {
        directory(option2.source, point, "mount-read");
        if (!option2.readOnly) {
          const key = directory(option2.source, point, "mount-write");
          if (key && option2.host === "path") writableBinds.push(key);
        }
      } else if (option2.kind === "env-file" || option2.kind === "host-env") {
        const source = option2.kind === "env-file" ? ["env-file", option2.value] : ["host-env"];
        forwarded.push(grant("FORWARDED_ENV", source, point));
      } else if (option2.kind === "device") {
        for (const access of deviceGrants(option2.value)) capabilities.push(grant("CAPABILITY", access, point));
      } else {
        const access = option2.kind === "cap" || option2.kind === "profile" ? [option2.kind, option2.value] : option2.kind;
        capabilities.push(grant("CAPABILITY", access, point));
      }
    }
    if (entry.unrestrictedGit) capabilities.push(grant("CAPABILITY", "unrestricted-git", locate?.(".args")));
    for (const i of entry.capabilities) {
      const flag = i === launch2.denoAllIndex ? "--allow-all" : i === launch2.denoWriteIndex ? "--allow-write" : server.args[i].toLowerCase();
      capabilities.push(grant("CAPABILITY", flag, locate?.(".args", i)));
    }
    const state = {
      target: target && digest(salt, "target", relative, origin.client, origin.scope, entry.container, entry.project, target),
      enabled: enabled !== false,
      approvals: sorted(approvals),
      restricted,
      tools: sorted(tools),
      forwarded: sorted(forwarded),
      roots: sorted(roots),
      capabilities: sorted(capabilities)
    };
    this.current.push({
      state,
      targetReview: entry.targetReview,
      toolPermission,
      location,
      ancestors,
      writable,
      writableBinds,
      points
    });
  }
};

// scanner/src/comparison.ts
var newTarget = "New server target or additional instance.";
var messages = {
  NEW_SERVER: newTarget + " Review its source and permissions.",
  PERMISSION_EXPANSION: "Declared access has increased. Confirm the additional permissions are required.",
  AMBIGUOUS_SERVER: "Cannot safely match this launch. Review duplicate targets or use an explicit entry point."
};
function parsePolicy(doc) {
  if (!isMap2(doc) || doc.policyVersion !== 1 || Object.keys(doc).some((k) => !["policyVersion", "rules", "exceptions"].includes(k))) inputError("INVALID_POLICY");
  const { rules = {}, exceptions = [] } = doc;
  if (!isMap2(rules) || !Array.isArray(exceptions) || exceptions.length > 1e3) inputError("INVALID_POLICY");
  const policy = { rules: {}, exceptions: /* @__PURE__ */ new Map() };
  for (const [key, value] of Object.entries(rules)) {
    if (!Object.hasOwn(messages, key) || value !== "HIGH" && value !== "WARN") inputError("INVALID_POLICY");
    policy.rules[key] = value;
  }
  const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  exceptions.forEach((entry, i) => {
    if (!isMap2(entry) || Object.keys(entry).length !== 4) inputError("INVALID_POLICY");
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
function wider(before, openBefore, after, openAfter, fallback) {
  if (openAfter) {
    if (!openBefore) return fallback;
    const excluded = new Set(after);
    return before.some((k) => !excluded.has(k)) ? fallback : void 0;
  }
  const old = new Set(before);
  return after.find((k) => openBefore ? old.has(k) : !old.has(k));
}
function expandedWrite(old, { ancestors, writable }, salt) {
  if (!writable) return;
  const protectedAt = (key, n = 0) => old.has(digest(salt, "DIRECTORY", readOnlyGrant(key, n)));
  for (const [root, exclusions] of writable) {
    if (protectedAt(root) || ancestors.get(root).some((p) => protectedAt(p))) return root;
    if (!protectedAt(root, 1)) continue;
    let covered = 0;
    for (const key of exclusions) {
      if (protectedAt(key)) covered++;
      else {
        let n = 0;
        while (protectedAt(key, n + 1)) n++;
        covered += n;
      }
    }
    if (protectedAt(root, covered + 1)) return root;
  }
}
function expansions(previous, current, salt) {
  const { state, toolPermission } = current;
  const changes = /* @__PURE__ */ new Map();
  if (!previous.enabled && state.enabled) changes.set("ENABLEMENT", "ENABLEMENT");
  function added(kind, before, after) {
    const old = new Set(before);
    const item = after.find((k) => !old.has(k));
    if (item) changes.set(kind, item);
  }
  const wildcard2 = digest(salt, "AUTO_APPROVE", "*");
  const except = digest(salt, "AUTO_APPROVE", allExcept);
  if (!previous.approvals.includes(wildcard2)) {
    const scope = (values) => values.filter((v) => v !== except);
    const approval = state.approvals.includes(wildcard2) ? wildcard2 : wider(
      scope(previous.approvals),
      previous.approvals.includes(except),
      scope(state.approvals),
      state.approvals.includes(except),
      except
    );
    if (approval) changes.set("AUTO_APPROVE", approval);
  }
  added("FORWARDED_ENV", previous.forwarded, state.forwarded);
  const oldRoots = new Set(previous.roots);
  const write = expandedWrite(oldRoots, current, salt);
  const newRoot = (key) => {
    const parents = current.ancestors.get(key);
    return parents && !oldRoots.has(key) && !parents.some((p) => oldRoots.has(p));
  };
  const directory = write ?? state.roots.find(newRoot);
  if (directory) changes.set("DIRECTORY", directory);
  added("CAPABILITY", previous.capabilities, state.capabilities);
  if (toolPermission) {
    const tool = wider(previous.tools, !previous.restricted, state.tools, !state.restricted, toolPermission);
    if (tool) changes.set(toolPermission, tool);
  }
  const bindWrite = directory !== void 0 && current.writableBinds.some(newRoot);
  return { changes, write, bindWrite };
}
function explainTarget(finding, review) {
  if (review.sources.length) {
    if (review.transportFinding) review.related.push(finding);
    finding.riskContext = "NEW_TARGET_CREDENTIAL";
    finding.message = newTarget;
    if (review.transport === "http") finding.message += " Switch to HTTPS first.";
    if (review.transport === "ws") finding.message += " Switch to WSS first.";
    if (review.transport === "unverified") finding.message += " Restore certificate verification first.";
    finding.message += " Review the source and permissions. Verify the " + review.destination + " is an intended recipient of the configured credentials (" + review.sources.join(", ") + ").";
  }
  if (review.oauth) finding.message += " Check the OAuth client, authorization server and token endpoint separately.";
  if (review.listenerKey) finding.message += " Review the listener key separately for inbound access.";
}
function expansionAdvice({ changes: grants, write, bindWrite }) {
  let message = write ? "Declared write access now includes a previously read-only directory. Review --read-only and --read-only-dir." : messages.PERMISSION_EXPANSION;
  if (bindWrite)
    message += " A host bind gained write access. Use :ro or readonly to limit host changes.";
  if (grants.has("MCP_TOOLS") || grants.has("CODEX_TOOLS"))
    message += " Restore tool filters to limit which tools can be called.";
  if (grants.has("AUTO_APPROVE"))
    message += " Require confirmation to limit unattended calls.";
  if (grants.has("AUTO_APPROVE") && (grants.has("DIRECTORY") || grants.has("CAPABILITY")))
    message += " Review server permissions separately. Prompts do not limit process access.";
  return message;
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
  function report(rule, item, previous, grants = /* @__PURE__ */ new Map(), message = messages[rule]) {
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
    const finding = { severity, rule, location, message, ...point && { point } };
    if (rule === "NEW_SERVER" && item.targetReview) explainTarget(finding, item.targetReview);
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
      const expansion = expansions(before, unmatched[0], baseline.salt);
      if (expansion.changes.size)
        report("PERMISSION_EXPANSION", unmatched[0], before, expansion.changes, expansionAdvice(expansion));
    } else {
      for (const item of unmatched) report("AMBIGUOUS_SERVER", item);
    }
  }
  return result;
}

// scanner/src/credentials.ts
var MASK = "<redacted>";
var sensitive = /token$|password$|passwd$|secret$|auth(?:orization|_header)?$|credentials?$|private[_-]?key$|api[_-]?key$|access[_-]?key$|(^|_)key$|^DATABASE_URL$|_DSN$|^COOKIE$|^(?:TOKEN|SECRET|PASSWORD|API_KEY)_/i;
var reference = /^(?:\$\{(?:env:|input:|config:)?[\w.-]+\}|\$[\w]+|%[\w]+%)$/;
var secretFlag = /^--(?:key|(?:[\w-]+-)?(?:(?:api|access|private|secret|signing)[-_]?key|token|pat|secret|password|passwd|credential|authorization|bearer))(?:=(.*))?$/i;
var dbScheme = /(?:postgres(?:ql)?|mysql|mariadb|mongodb(?:\+srv)?|rediss?|mssql|sqlserver|amqps?|cockroachdb|clickhouse)(?:\+\w+)?:\/\//i;
var dbPassword = new RegExp(dbScheme.source + /[^/@:\s]*:([^/@\s]+)@/.source, "i");
var knownTokenLiteral = /(?:^|[\s=:'"])(?:sk-ant-[A-Za-z0-9_-]{12,}|sk-(?:proj|live|test)-[A-Za-z0-9_-]{12,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|xox[baprs]-[A-Za-z0-9-]{12,}|AKIA[0-9A-Z]{16}|ASIA[0-9A-Z]{16}|glpat-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z_-]{35}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})(?:$|[\s'"])/;
function credentialValue(value, layout) {
  if (layout === "flowise") return value.replace(/\{\{\$vars\.([a-zA-Z_]\w*(?:\.[a-zA-Z_]\w*)*)\}\}/g, "${$1}");
  if (layout === "sim") return value.replace(/\{\{\s*([a-z_]\w*)\s*\}\}/gi, "${$1}");
  if (layout === "continue")
    return value.replace(/\$\{\{\s*(?:secrets|inputs)\.([\w.-]+)\s*\}\}/g, "${$1}");
  return value;
}
var authScheme = /^(?:Bearer|Basic|Token)\s+/i;
function valueReference(token, layout) {
  const braceEnv = layout === "opencode" || layout === "mcp";
  return reference.test(token) || braceEnv && /^\{env:[a-z_][a-z0-9_]*\}$/i.test(token) || layout === "opencode" && /^\{file:[^{}\r\n]+\}$/.test(token) && Boolean(token.slice(6, -1).trim());
}
function isCredentialReference(value, layout) {
  return valueReference(value.replace(authScheme, ""), layout);
}
function masked(value, layout) {
  return layout === "langflow" && value === "********";
}
function hasMaskedCredentials(server, network, layout) {
  if (layout !== "langflow") return false;
  const args = server.args ?? [];
  const headers = network.authArgs;
  return [server.env, server.headers].some((values) => Object.values(values ?? {}).some((value) => masked(value, layout))) || args.some((value, i) => masked(value, layout) && (args[i - 2] === "--headers" || headers?.has(i)));
}
function credentialHeader(key, value) {
  return sensitive.test(key) || /^(?:Bearer|Basic|Token)\s+\S/i.test(value) || knownTokenLiteral.test(value);
}
function headerBinding(key, value, layout) {
  return Boolean(value.trim() && !masked(value, layout) && credentialHeader(key, credentialValue(value.trim(), layout)));
}
function literalHeader(key, value, layout) {
  if (masked(value, layout)) return false;
  const v = credentialValue(value.trim(), layout);
  return v && !isCredentialReference(v, layout) && credentialHeader(key, v);
}
function serializedCredentials(raw, layout, kind = "headers") {
  if (kind === "clientInfo" && raw.startsWith("@")) return { invalid: false, literal: false };
  if (masked(raw, layout) || valueReference(credentialValue(raw.trim(), layout), layout))
    return { invalid: false, literal: false };
  const data = decodeJsonField(raw);
  if (!isMap2(data)) return { invalid: true, literal: false };
  if (kind === "clientInfo") {
    const value = data.client_secret;
    return {
      invalid: value !== void 0 && typeof value !== "string",
      literal: typeof value === "string" && Boolean(value.trim()) && !valueReference(credentialValue(value.trim(), layout), layout)
    };
  }
  let invalid2 = false;
  let literal = false;
  let binding = false;
  for (const [key, value] of Object.entries(data)) {
    if (typeof value !== "string" || !key.trim()) invalid2 = true;
    if (typeof value !== "string") continue;
    if (literalHeader(key, value, layout)) literal = true;
    if (headerBinding(key, value, layout)) binding = true;
  }
  return { invalid: invalid2, literal, binding: !invalid2 && binding };
}
function checkNotionHeaders(raw, add, layout, index) {
  const checked = raw ? serializedCredentials(raw, layout) : { invalid: false, literal: false };
  if (checked.literal)
    add(
      "HIGH",
      "REMOTE_SECRET",
      index === void 0 ? ".env" : ".args[" + index + "]",
      "Literal credential in Notion headers. Use a client-supported secret reference and keep tokens out of arguments.",
      { value: MASK },
      index === void 0 ? notionHeaders : void 0
    );
  return checked;
}
function ragflowCredentials(variables, headers) {
  const token = variables.authorization_token;
  const tokenSet = typeof token === "string" && Boolean(token.trim());
  let bound = headers === void 0 && tokenSet;
  const tokenLiteral = tokenSet && literalHeader("Authorization", token);
  let variable;
  const bindings = /* @__PURE__ */ new Map();
  for (const [key, value] of Object.entries(headers ?? {})) {
    const match = /^(?:(Bearer|Basic|Token)\s+)?\$(?:([a-z_]\w*)|\{([a-z_]\w*)\})$/i.exec(value.trim());
    if (!match) continue;
    const name = match[2] ?? match[3];
    if (name === "authorization_token") {
      if (tokenSet) bound = true;
      continue;
    }
    if (["type", "url", "tools", "headers"].includes(name) || !Object.hasOwn(variables, name)) continue;
    bindings.set(name, Boolean(match[1]) || sensitive.test(key) || bindings.get(name) === true);
  }
  for (const [name, credential2] of bindings) {
    const value = variables[name];
    if (typeof value !== "string") continue;
    const key = credential2 ? "Authorization" : name;
    if (headerBinding(key, value)) bound = true;
    if (literalHeader(key, value)) {
      variable = name;
      break;
    }
  }
  return { bound, tokenLiteral, variable };
}
function hasSecretQuery(params, layout) {
  for (const [key, value] of params) {
    if (!value.trim() || isCredentialReference(value.trim(), layout)) continue;
    if (knownTokenLiteral.test(value)) return true;
    const name = key.replace(/([a-z0-9])([A-Z])/g, "$1_$2");
    if (/^(?:key|accesstoken|authtoken|clientsecret)$/i.test(name) || /(?:^|[-_.])(?:token|secret|password|passwd|auth|authorization|sig|signature|(?:api|access|private)[_-]?key)$/i.test(name))
      return true;
  }
  return false;
}
function isLoopbackHost(hostname) {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  return /^localhost\.?$/.test(h) || h === "::1" || /^127(?:\.\d{1,3}){3}$/.test(h) || /^::ffff:7f[\da-f]{2}:[\da-f]{1,4}$/.test(h);
}
function literalUserInfo(value, layout) {
  if (!value || valueReference(value, layout)) return false;
  try {
    return !valueReference(decodeURIComponent(value), layout);
  } catch {
    return true;
  }
}
function parseUrl(rawUrl) {
  try {
    return new URL(rawUrl);
  } catch {
    return void 0;
  }
}
function inspectRemoteUrl(rawUrl, field, add, layout, kind = "mcp", review) {
  const parsed = parseUrl(rawUrl);
  if (!parsed) return;
  const proto = parsed.protocol.toLowerCase();
  const hostnameReference = kind === "oauth" && reference.test(parsed.hostname);
  const embedded = literalUserInfo(parsed.password || parsed.username, layout) || hasSecretQuery(parsed.searchParams, layout);
  if (embedded) review?.sources.unshift("URL credentials");
  const credential2 = embedded || Boolean(review?.sources.length);
  if (kind !== "header" && (proto === "http:" || kind === "mcp" && proto === "ws:") && !isLoopbackHost(parsed.hostname) && !hostnameReference) {
    const message = kind === "oauth" ? "OAuth authorization or token endpoint uses HTTP outside loopback. Use HTTPS for authorization and token exchange." : "Unencrypted remote MCP endpoint. Use HTTPS or WSS for non-loopback hosts.";
    const evidence = embedded ? "A credential in this URL" : "A credential configured for this endpoint";
    if (review) review.transport = proto === "ws:" ? "ws" : "http";
    const finding = add(
      "HIGH",
      "INSECURE_REMOTE_URL",
      field,
      credential2 ? message + " " + evidence + " could travel in cleartext. Require TLS before sending credentials." : message,
      credential2 ? { riskContext: "CLEARTEXT_CREDENTIAL" } : void 0
    );
    if (review && credential2) review.transportFinding = finding;
  }
  if (embedded) {
    const finding = add(
      "HIGH",
      "REMOTE_SECRET",
      field,
      "Credential embedded in remote endpoint URL. Move authentication to variable-backed headers.",
      { value: MASK }
    );
    if (review) review.urlSecret = finding;
  }
  return review;
}
var libreChatUserFields = /* @__PURE__ */ new Set([
  "ID",
  "NAME",
  "USERNAME",
  "EMAIL",
  "PROVIDER",
  "ROLE",
  "GOOGLEID",
  "FACEBOOKID",
  "OPENIDID",
  "SAMLID",
  "LDAPID",
  "GITHUBID",
  "DISCORDID",
  "APPLEID",
  "IDONTHESOURCE",
  "EMAILVERIFIED",
  "TWOFACTORENABLED",
  "TERMSACCEPTED",
  "TERMSACCEPTEDAT"
]);
var libreChatHeaderTokens = /* @__PURE__ */ new Set([
  "LIBRECHAT_OPENID_ACCESS_TOKEN",
  "LIBRECHAT_OPENID_ID_TOKEN",
  "LIBRECHAT_OPENID_TOKEN",
  "LIBRECHAT_GRAPH_ACCESS_TOKEN"
]);
function libreChatReference(value, field, variables) {
  const name = /^\{\{([a-zA-Z_]\w*)\}\}$/.exec(value)?.[1];
  if (!name) return false;
  const prefix = "LIBRECHAT_USER_";
  if (name.startsWith(prefix) && libreChatUserFields.has(name.slice(prefix.length))) return true;
  if (field !== ".headers") return false;
  if (libreChatHeaderTokens.has(name)) return true;
  if (!isMap2(variables) || !Object.hasOwn(variables, name)) return false;
  const spec = variables[name];
  return isMap2(spec) && typeof spec.title === "string" && Boolean(spec.title.trim()) && typeof spec.description === "string" && Boolean(spec.description.trim()) && (spec.sensitive === void 0 || typeof spec.sensitive === "boolean");
}
function checkHeaders(headers, field, add, layout, auth) {
  for (const [key, value] of Object.entries(headers ?? {})) {
    if (!literalHeader(key, value, layout)) continue;
    if (auth?.client === "LibreChat" && libreChatReference(value.trim().replace(authScheme, ""), field, auth.customUserVars)) continue;
    return add(
      "HIGH",
      "REMOTE_SECRET",
      field,
      "Literal credential in remote headers. Reference an environment or input variable instead.",
      { value: MASK },
      key
    );
  }
}
function checkEndpoints(server, options, add, auth) {
  const codex = options.origin?.client === "Codex";
  const { layout } = options;
  const fields = ["url", "serverUrl", "httpUrl"].filter((key2) => server[key2]?.trim());
  const direct2 = !server.command && fields.length === 1;
  const ragflow = layout === "ragflow" && server.ragflowVariables ? ragflowCredentials(server.ragflowVariables, server.headers) : void 0;
  const key = auth?.adminKey?.value.trim();
  let review;
  if (direct2) {
    const sources = [];
    if (auth?.bearerTokenEnvVar?.trim()) sources.push("bearer token variable");
    if (Object.entries(auth?.envHttpHeaders ?? {}).some(([name, value]) => sensitive.test(name) && value.trim()))
      sources.push("environment-backed headers");
    if (ragflow?.bound && !server.headers) sources.push("authorization token");
    if (auth?.adminKey?.header && key || layout === "continue" && server.url && server.apiKey?.trim())
      sources.push("API key");
    if (ragflow?.bound && server.headers || Object.entries(server.headers ?? {}).some(([name, value]) => headerBinding(name, value, layout)))
      sources.push("request headers");
    const oauth = Boolean(auth?.clientSecret?.value.trim() || auth?.endpoints?.some((e) => e.value.trim()) || Object.entries(auth?.oauthHeaders ?? {}).some(([name, value]) => headerBinding(name, value, layout)));
    review = { destination: "MCP endpoint", sources, oauth, related: [] };
  }
  for (const field of fields) {
    const url = credentialValue(server[field].trim(), layout);
    review = inspectRemoteUrl(url, "." + field, add, layout, "mcp", review);
  }
  for (const { key: key2, value } of auth?.endpoints ?? [])
    inspectRemoteUrl(credentialValue(value.trim(), layout), ".oauth." + key2, add, layout, "oauth");
  const secret = auth?.clientSecret?.value.trim();
  if (auth?.clientSecret && secret && !valueReference(secret, layout) && !(auth.client === "LibreChat" && libreChatReference(secret, ".oauth.client_secret"))) {
    add(
      "HIGH",
      "REMOTE_SECRET",
      ".oauth." + auth.clientSecret.key,
      "OAuth client secret stored in configuration. Keep this file private and out of version control.",
      { value: MASK }
    );
  }
  if (key && !reference.test(key)) {
    const finding = add("HIGH", "REMOTE_SECRET", ".apiKey.key", "Literal admin API key. Use an environment variable reference.", { value: MASK });
    if (auth?.adminKey?.header) review?.related.push(finding);
  }
  if (auth?.oauthHeaders) checkHeaders(auth.oauthHeaders, ".oauth_headers", add, layout, auth);
  if (layout === "continue" && server.url && server.apiKey && literalHeader("Authorization", server.apiKey, layout)) {
    const finding = add("HIGH", "REMOTE_SECRET", ".apiKey", "Literal API key for a remote MCP server. Use a secret reference.", { value: MASK });
    review?.related.push(finding);
  }
  if (ragflow?.tokenLiteral) {
    const finding = add(
      "HIGH",
      "REMOTE_SECRET",
      ".authorization_token",
      "Literal RAGFlow authorization token. Remove the token and keep exports private.",
      { value: MASK }
    );
    if (ragflow.bound && !server.headers) review?.related.push(finding);
  }
  if (ragflow?.variable) {
    const finding = add(
      "HIGH",
      "REMOTE_SECRET",
      ".variables",
      "A RAGFlow header references a credential stored in the same server entry. Remove the literal value.",
      { value: MASK },
      ragflow.variable
    );
    review?.related.push(finding);
  }
  const header = checkHeaders(server.headers, codex ? ".http_headers" : ".headers", add, layout, auth);
  if (header) review?.related.push(header);
  return review;
}
function parseHeaderLine(header) {
  const colon = header.indexOf(":");
  if (colon < 1) return;
  const name = header.slice(0, colon).trim();
  if (/^[\w-]+$/.test(name)) return { name, value: header.slice(colon + 1) };
}
function argumentHeader(arg) {
  const header = parseHeaderLine(arg.replace(/^(?:--header=|-H=?)/, ""));
  return header && literalHeader(header.name, header.value);
}
function bridgeHeaders(network, env, layout) {
  const parsed = /* @__PURE__ */ new Map();
  const headers = /* @__PURE__ */ new Map();
  const bindings = /* @__PURE__ */ new Set();
  const proxy = network.bridge === "mcp-proxy";
  const token = proxy ? env.API_ACCESS_TOKEN : network.bearer?.value;
  const sources = [];
  if (token && headerBinding("Authorization", token, layout)) {
    sources.push(proxy ? "access token" : "bearer token");
    if (network.bearer) bindings.add(network.bearer.index);
  }
  if (network.basicPassword?.value && headerBinding("Authorization", network.basicPassword.value, layout)) {
    sources.push("Basic authentication");
    bindings.add(network.basicPassword.index);
  }
  let oauth = Boolean(network.oauthClient || network.oauthUrl?.value.trim());
  let serialized;
  for (const { value, index } of network.headerLines ?? []) {
    const header = parseHeaderLine(value);
    if (header) headers.set(header.name.toLowerCase(), { value: header.value, index });
  }
  for (const [index, auth] of network.authArgs ?? []) {
    if (auth.kind === "headers") {
      const result = serializedCredentials(auth.value, layout);
      parsed.set(index, result);
      serialized = result.binding ? index : void 0;
    } else if (auth.kind === "clientInfo" && auth.value.trim()) {
      oauth = true;
    } else if (auth.kind === "header") {
      const name = auth.key.toLowerCase();
      if (network.bridge === "aws" && /^(authorization|date|x-amz-date|x-amz-security-token)$/.test(name)) continue;
      headers.set(name, { value: auth.value, index });
    }
  }
  let bound = serialized !== void 0;
  if (serialized !== void 0) bindings.add(serialized);
  for (const [key, { value, index }] of headers) {
    if (!headerBinding(key, value, layout)) continue;
    bound = true;
    bindings.add(index);
  }
  if (bound) sources.push("request headers");
  const review = { destination: "bridge upstream", sources, oauth, listenerKey: network.listenerKey, related: [] };
  return { parsed, review, bindings };
}
var passwordQuery = /[?&](?:password|passwd)=([^&\s]+)/i;
var assignment = /^(?:--)?[\w-]*(?:TOKEN|SECRET|PASSWORD|PASSWD|API_KEY|PRIVATE_KEY|ACCESS_KEY)=(.+)/i;
var inlineFlag = /(?:^|\s)--(?:[\w-]+-)?(?:api[-_]?key|token|pat|secret|password)(?:=|\s+(?!-))(\S+)/i;
function checkArguments(server, env, add, network, layout, headerArgs) {
  const { command: command2 = "", args = [] } = server;
  const headers = network.upstream && bridgeHeaders(network, env, layout);
  const unique = !server.url?.trim() && !server.serverUrl?.trim() && !server.httpUrl?.trim();
  let bridgeReview;
  let invalid2 = false;
  const argument = (value) => layout === "flowise" ? credentialValue(value, layout) : value;
  const expansion = "A credential reference may expand into process arguments. Use a credential provider outside argv.";
  let lastSecretIndex;
  const reportSecret = (index, reference2 = false) => {
    if (index === lastSecretIndex) return;
    lastSecretIndex = index;
    const finding = add(
      "HIGH",
      "ARG_SECRET",
      index === -1 ? ".command" : ".args[" + index + "]",
      reference2 ? expansion : "A secret argument can appear in process listings. Move it out of argv.",
      { value: MASK }
    );
    if (headers?.bindings.has(index)) headers.review.related.push(finding);
  };
  for (let i = -1; i < args.length; i++) {
    const arg = argument(i === -1 ? command2 : args[i]);
    const auth = network.authArgs?.get(i);
    if (!arg && !auth) continue;
    const raw = headerArgs?.get(i);
    if (raw !== void 0) {
      const checked = checkNotionHeaders(raw, add, layout, i);
      if (checked.invalid) invalid2 = true;
      if (checked.literal) continue;
    }
    const at = i === -1 ? ".command" : ".args[" + i + "]";
    if (auth?.kind === "secret") {
      if (auth.value.trim()) reportSecret(i, isCredentialReference(credentialValue(auth.value.trim(), layout), layout));
      continue;
    }
    if (auth?.kind === "header") {
      const value2 = credentialValue(auth.value.trim(), layout);
      if (isCredentialReference(value2, layout)) continue;
      if (literalHeader(auth.key, auth.value, layout)) {
        reportSecret(i);
        continue;
      }
      if (/^(?:https?|wss?):\/\//i.test(value2)) {
        inspectRemoteUrl(value2, at, add, layout, "header");
        continue;
      }
    } else if (auth) {
      const checked = headers?.parsed.get(i) ?? serializedCredentials(auth.value, layout, auth.kind);
      if (checked.invalid) invalid2 = true;
      if (checked.literal) reportSecret(i);
      if (!checked.invalid || checked.literal) continue;
    }
    const token = network.oauthUrl?.index === i;
    const endpoint2 = token ? network.oauthUrl : network.upstream?.index === i ? network.upstream : void 0;
    const url = endpoint2 ? argument(endpoint2.value) : arg.replace(/^--(?:url|endpoint|server-url|mcp-url|sse-url)=/i, "");
    if (/^(?:https?|wss?):\/\//i.test(url)) {
      const upstream = unique && !token && network.upstream?.index === i && /^https?:\/\//i.test(url);
      const review = inspectRemoteUrl(url, at, add, layout, token ? "oauth" : "mcp", upstream ? headers?.review : void 0);
      if (upstream) bridgeReview = review;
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
    const candidate = separate ? argument(args[i + 1] ?? "") : flag?.[1];
    const flagValue = separate && /^--?[\w-]+(?:=|$)/.test(candidate ?? "") ? void 0 : candidate;
    const value = flagValue || assignment.exec(arg)?.[1] || inlineFlag.exec(arg)?.[1];
    if (!value && !argumentHeader(arg) && !knownTokenLiteral.test(arg)) continue;
    reportSecret(separate && flagValue ? i + 1 : i, Boolean(value && isCredentialReference(value.trim())));
  }
  return { invalid: invalid2, bridgeReview };
}
function hasDatabasePassword(value, layout) {
  if (dbScheme.exec(value)?.index !== 0) return false;
  const uri = credentialValue(value, layout).replace(/\$?\{[^{}]*\}/g, (token) => valueReference(token, layout) ? "${REF}" : token).split("#", 1)[0];
  const query = uri.indexOf("?");
  const password = dbPassword.exec(query < 0 ? uri : uri.slice(0, query));
  if (password?.index === 0 && literalUserInfo(password[1], layout)) return true;
  if (query < 0) return false;
  for (const [key, item] of new URLSearchParams(uri.slice(query + 1))) {
    if (/^(?:password|passwd)$/i.test(key) && item.trim() && !valueReference(item.trim(), layout)) return true;
  }
  return false;
}
function checkEnvironment(configured, env, args, command2, add, layout) {
  const vars = [];
  let database;
  for (const [key, raw] of Object.entries(configured)) {
    const value = raw.trim();
    if (hasDatabasePassword(value, layout)) database ??= key;
    else if (value && sensitive.test(key)) vars.push(key);
  }
  if (database !== void 0)
    add(
      "HIGH",
      "DB_PASSWORD",
      ".env",
      "Database password in a configured environment value. Use a password-free URI and a credential provider.",
      { value: MASK },
      database
    );
  if (vars.length) {
    const values = /* @__PURE__ */ new Set([...Object.values(configured), ...Object.values(env), ...args, command2]);
    const keys = vars.map(
      (k) => !values.has(k) && /^[a-zA-Z_][a-zA-Z_0-9]{0,63}$/.test(k) ? k : MASK
    );
    const literalCount = vars.filter((k) => !masked(configured[k], layout) && !isCredentialReference(credentialValue(configured[k].trim(), layout), layout)).length;
    add("INFO", "ENV_CREDENTIALS", ".env", "Review credential lifetime and storage.", {
      count: keys.length,
      keys,
      literalCount,
      value: MASK
    }, vars[0]);
  }
}

// scanner/src/network.ts
function wildcard(host) {
  if (host?.value === "0.0.0.0" || host?.value === "::") return host.index;
}
function option(args, i, end) {
  const arg = args[i];
  const eq = arg.indexOf("=");
  if (eq >= 0) return { key: arg.slice(0, eq), index: i, value: arg.slice(eq + 1) };
  if (i + 1 < end && !args[i + 1].startsWith("-")) return { key: arg, index: i + 1, value: args[i + 1] };
  return { key: arg, index: i, value: "" };
}
var proxyValues = /* @__PURE__ */ new Set([
  "--transport",
  "--client-id",
  "--client-secret",
  "--token-url",
  "--username",
  "--password",
  "--cwd",
  "--log-level",
  "--named-server-config",
  "--port",
  "--host",
  "--auth-bearer-token",
  "--initialization-timeout",
  "--sse-port",
  "--sse-host",
  "--allowed-host",
  "--expose-header"
]);
function pythonProxy(args, start, end) {
  const authArgs = /* @__PURE__ */ new Map();
  let target;
  let tokenUrl;
  let host;
  let legacyHost;
  let tlsDisabled;
  let named = false;
  let username = "";
  let password;
  let basic = true;
  let oauthClient = false;
  for (let i = start; i < end; i++) {
    const arg = args[i];
    if (!arg.startsWith("-")) {
      target ??= { value: arg, index: i };
      continue;
    }
    if (arg === "--headers" || arg === "-H" || arg === "--env" || arg === "-e" || arg === "--named-server") {
      if (i + 2 >= end) break;
      if (arg === "--headers" || arg === "-H")
        authArgs.set(i + 2, { kind: "header", key: args[i + 1], value: args[i + 2] });
      if (arg === "--named-server") named = true;
      i += 2;
      continue;
    }
    if (arg === "--allow-origin") {
      while (i + 1 < end && !args[i + 1].startsWith("-")) i++;
      continue;
    }
    if (arg === "--digest") basic = false;
    if (arg === "--no-verify-ssl") {
      tlsDisabled = i;
      continue;
    }
    const { key, value, index } = option(args, i, end);
    if (key !== "--verify-ssl" && !proxyValues.has(key)) continue;
    i = index;
    if (key === "--verify-ssl") tlsDisabled = /^(?:0|no|off|false)$/i.test(value.trim()) ? i : void 0;
    if (key === "--host") host = { value, index: i };
    if (key === "--sse-host") legacyHost = { value, index: i };
    if (key === "--named-server-config") named = Boolean(value);
    if (key === "--client-id" || key === "--client-secret" || key === "--token-url") {
      basic = false;
      if (value.trim()) oauthClient = true;
    }
    if (key === "--username") username = value;
    if (key === "--password") password = { value, index };
    if (key === "--token-url") tokenUrl = { value, index: i };
  }
  if (!target && args[end + 1]) target = { value: args[end + 1], index: end + 1 };
  if (target && /^https?:\/\//.test(target.value)) {
    const basicPassword = basic && username.trim() ? password : void 0;
    return { bridge: "mcp-proxy", authArgs, upstream: target, oauthUrl: tokenUrl, oauthClient, tlsDisabled, basicPassword };
  }
  return { authArgs, wildcard: target || named ? wildcard(host ?? legacyHost) : void 0 };
}
function mcpRemote(args, start) {
  const authArgs = /* @__PURE__ */ new Map();
  let upstream;
  let oauthUrl;
  const headerLines = [];
  let enableProxy = false;
  for (let i = start; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--header" || arg === "--header-command" || arg === "--header-file") {
      if (arg === "--header" && args[i + 1]) headerLines.push({ value: args[i + 1], index: i + 1 });
      i++;
      continue;
    }
    upstream ??= { index: i, value: arg };
    if (arg === "--enable-proxy") enableProxy = true;
    if (i + 1 >= args.length) continue;
    if (arg === "--static-oauth-client-info")
      authArgs.set(i + 1, { kind: "clientInfo", value: args[i + 1] });
    if (arg === "--token-endpoint" || arg === "--authorization-server")
      oauthUrl = { index: i + 1, value: args[i + 1] };
  }
  return { bridge: "mcp-remote", upstream, oauthUrl, enableProxy, authArgs, headerLines };
}
var awsValues = /* @__PURE__ */ new Set([
  "--service",
  "--region",
  "--log-level",
  "--retries",
  "--timeout",
  "--connect-timeout",
  "--read-timeout",
  "--write-timeout",
  "--tool-timeout"
]);
function awsProxy(args, start, end) {
  const authArgs = /* @__PURE__ */ new Map();
  let upstream;
  let profileUrl;
  for (let i = start; i < end; i++) {
    const arg = args[i];
    if (!arg.startsWith("-")) {
      upstream ??= { index: i, value: arg };
      continue;
    }
    if (arg === "--profile" || arg === "--metadata") {
      while (i + 1 < end && !args[i + 1].startsWith("-")) i++;
      if (arg === "--profile" && args[i].includes("://")) profileUrl = { index: i, value: args[i] };
      continue;
    }
    const { key, index, value } = option(args, i, end);
    if (key === "--header") {
      const eq = value.indexOf("=");
      if (eq > 0) authArgs.set(index, { kind: "header", key: value.slice(0, eq).trim(), value: value.slice(eq + 1) });
      i = index;
    } else if (awsValues.has(key)) i = index;
  }
  if (!upstream && args[end + 1]) upstream = { index: end + 1, value: args[end + 1] };
  return { bridge: "aws", upstream: upstream ?? profileUrl, authArgs };
}
function mcpoLaunch(args, start, end) {
  const authArgs = /* @__PURE__ */ new Map();
  const headers = [];
  let host;
  let config = false;
  let remote = false;
  let listenerKey = false;
  for (let i = start; i < end; i++) {
    const arg = args[i];
    if (!arg.startsWith("-")) continue;
    const { key, value, index } = /^-[Hk]./.test(arg) ? { key: arg.slice(0, 2), value: arg.slice(2), index: i } : option(args, i, end);
    if (key === "--host" || key === "-h") host = { index, value };
    if (key === "--config" || key === "-c") config = Boolean(value);
    if (key === "--type" || key === "--server-type") remote = /^(sse|streamable[-_]?http)$/.test(value);
    if (key === "--header" || key === "-H") headers.push({ index, value });
    if (key === "-k" || key === "--api-key") listenerKey = Boolean(value.trim());
    if (key === "-k") authArgs.set(index, { kind: "secret", value });
  }
  const target = args[end + 1];
  let upstream;
  if (!config && remote && target) {
    upstream = { index: end + 1, value: target };
    for (const { index, value } of headers) authArgs.set(index, { kind: "headers", value });
  }
  return { bridge: "mcpo", upstream, authArgs, listenerKey, wildcard: config || target ? wildcard(host) : void 0 };
}
function networkLaunch(launch2, args) {
  if (launch2.containerOptions || launch2.shellCommand !== void 0) return {};
  const proxy = runsPythonTool(launch2, args, "mcp-proxy");
  const mcpo = runsPythonTool(launch2, args, "mcpo");
  const name = serverName(launch2, args);
  const browser = name === "@playwright/mcp";
  const gateway = name === "supergateway";
  if (name === "mcp-remote") return mcpRemote(args, launch2.offset);
  const aws = runsPythonTool(launch2, args, "mcp-proxy-for-aws") || runsPythonTool(launch2, args, "mcp-proxy-for-aws-cli");
  if (!proxy && !mcpo && !browser && !gateway && !aws) return {};
  const start = launch2.offset;
  const separator = args.indexOf("--", start);
  const end = separator < 0 ? args.length : separator;
  if (proxy) return pythonProxy(args, start, end);
  if (aws) return awsProxy(args, start, end);
  if (mcpo) return mcpoLaunch(args, start, end);
  const authArgs = /* @__PURE__ */ new Map();
  let host;
  let upstream;
  const headerLines = [];
  let bearer;
  let oauthClient = false;
  let output2;
  let inactive = false;
  let stdio = false;
  let config = false;
  let tlsDisabled;
  let listen = false;
  for (let i = start; i < end; i++) {
    const arg = args[i];
    if (browser && arg === "--ignore-https-errors") tlsDisabled = i;
    if (!arg.startsWith("-")) continue;
    const { key, value, index } = option(args, i, end);
    if (key === "--host") host = { value, index };
    if (browser && key === "--port") listen = /^\d{1,5}$/.test(value) && Number(value) <= 65535;
    if (gateway) {
      if (key === "--header") headerLines.push({ value, index });
      if (key === "--oauth2Bearer" || key === "--oauth2-bearer") bearer = { value, index };
      if (key === "--oauthClientSecret" && value.trim()) oauthClient = true;
      if (key === "--oauth2Bearer" || key === "--oauthClientSecret")
        authArgs.set(index, { kind: "secret", value });
      if (/^--(?:printConfig|print-config|checkConfig|check-config)(?:=true)?$/.test(arg) && (arg.includes("=") || args[i + 1] !== "false")) inactive = true;
      if (key === "--config") config = Boolean(value);
      if (key === "--stdio") stdio = Boolean(value);
      if (key === "--sse" || key === "--streamableHttp" || key === "--streamable-http") {
        if (upstream) inactive = true;
        upstream = { value, index };
      }
      if (key === "--outputTransport" || key === "--output-transport") output2 = value;
    }
  }
  if (gateway) {
    if (inactive) return { authArgs };
    if (config) {
      if (stdio || upstream || output2 !== void 0) return { authArgs };
      listen = true;
    } else {
      if (stdio ? upstream : !upstream?.value) return { authArgs };
      listen = output2 === void 0 ? stdio : ["sse", "streamableHttp", "ws"].includes(output2);
    }
    if (host?.value === "[::]") host.value = "::";
  }
  const listener = listen ? wildcard(host) : void 0;
  return gateway ? { bridge: "supergateway", upstream, authArgs, headerLines, bearer, oauthClient, wildcard: listener } : { wildcard: listener, tlsDisabled };
}
function disablesTLS(key, value) {
  return key === "GIT_SSL_NO_VERIFY" ? value !== void 0 : value === "0";
}
function checkTransport(args, serverFlagStart, launch2, network, context, envLocation, add, review) {
  if (network.wildcard !== void 0)
    add(
      "WARN",
      "WILDCARD_BIND",
      ".args[" + network.wildcard + "]",
      "The listener requests all interfaces. Prefer a loopback address or review access controls and authentication."
    );
  const key = tlsVariables.find((k) => !context.unset?.has(k) && disablesTLS(k, context.env[k]));
  const container = launch2.containerEnv;
  const containerKey = container && tlsVariables.find((k) => disablesTLS(k, container.get(k)?.value));
  const index = (containerKey ? container?.get(containerKey)?.index : void 0) ?? network.tlsDisabled ?? args.findIndex((a, i) => i >= serverFlagStart && (a === "--insecure" || a === "--no-check-certificate"));
  if (key || index !== -1) {
    const node = network.bridge === "mcp-remote" || network.bridge === "supergateway";
    const affectsBridge = key ? node && key === "NODE_TLS_REJECT_UNAUTHORIZED" && !["bun", "bunx", "deno"].includes(launch2.runner) : network.bridge === "mcp-proxy" && network.tlsDisabled !== void 0;
    const combined = review?.sources.length && affectsBridge && /^https:\/\//i.test(network.upstream?.value ?? "");
    const message = "A setting disables TLS verification. Remove the override and configure trusted certificates.";
    const finding = add(
      "HIGH",
      "TLS_DISABLED",
      key ? envLocation(key) : ".args[" + index + "]",
      combined ? message + " Verify the HTTPS destination before forwarding configured credentials." : message,
      combined ? { riskContext: "TLS_DISABLED_CREDENTIAL" } : void 0,
      key
    );
    if (combined) {
      review.transport = "unverified";
      review.transportFinding = finding;
    }
  }
}
var nodeLaunchers = /* @__PURE__ */ new Set(["node", "npm", "npx", "pnpm", "pnpx", "yarn", "bunx", "bun", "tsx", "ts-node"]);
var proxyKeys = ["HTTP_PROXY", "HTTPS_PROXY", "http_proxy", "https_proxy"];
var noProxyKeys = ["NO_PROXY", "no_proxy"];
function checkProxy(launchInfo, network, context, args, options, envLocation, add) {
  const { env, host } = context;
  const name = serverName(launchInfo, args);
  const { runner, containerEnv } = launchInfo;
  const value = (key) => env[key] ?? host[key];
  const proxy = proxyKeys.find((k) => value(k)?.trim());
  const option2 = nodeOptionsProxy(value("NODE_OPTIONS") ?? "");
  const nodeEnabled = launchInfo.proxyFlag?.enabled ?? option2 ?? value("NODE_USE_ENV_PROXY") === "1";
  const nodeLauncher = nodeLaunchers.has(runner);
  const unknownNode = !known.has(name) && nodeLauncher;
  let wildcardNoProxy;
  if (nodeLauncher || direct.has(name)) {
    const key = value("no_proxy") ? "no_proxy" : "NO_PROXY";
    if (/(?:^|,)\s*\*\s*(?:,|$)/.test(value(key) ?? "")) wildcardNoProxy = key;
  } else wildcardNoProxy = noProxyKeys.find((k) => value(k)?.trim() === "*");
  const containerBypass = containerEnv && noProxyKeys.map((k) => containerEnv.get(k)).find((e) => e?.value.trim() === "*");
  if (containerBypass || wildcardNoProxy) {
    add(
      "WARN",
      "PROXY_REVIEW",
      containerBypass ? ".args[" + containerBypass.index + "]" : envLocation(wildcardNoProxy),
      "A wildcard in NO_PROXY can bypass the proxy for all destinations. Restrict the list to required hosts.",
      void 0,
      containerBypass ? void 0 : wildcardNoProxy
    );
  } else if (options.requireProxy && !proxy && (direct.has(name) || unknownNode)) {
    add("WARN", "PROXY_REVIEW", envLocation(...proxyKeys), "No HTTP_PROXY or HTTPS_PROXY found. Check the launch environment.");
  } else if ((direct.has(name) || proxy && unknownNode) && !nodeEnabled && !network.enableProxy) {
    const flag = launchInfo.proxyFlag;
    if (flag || option2 === false) {
      add(
        "WARN",
        "PROXY_REVIEW",
        flag ? ".args[" + flag.index + "]" : envLocation("NODE_OPTIONS"),
        "Node proxy opt-in is explicitly disabled. Review the launch options and proxy routing.",
        void 0,
        flag ? void 0 : "NODE_OPTIONS"
      );
      return;
    }
    add(
      "WARN",
      "PROXY_REVIEW",
      envLocation("NODE_USE_ENV_PROXY", "NODE_OPTIONS", proxy),
      proxy ? "Proxy variables found. Verify routing and Node support for NODE_USE_ENV_PROXY=1." : "No proxy opt-in found. If a proxy is required, check the actual Node launch environment.",
      void 0,
      proxy
    );
  }
}

// scanner/src/shell.ts
function stdoutDownload([command2, ...args]) {
  if (!command2 || !args.some((arg) => /^https?:\/\//i.test(arg))) return false;
  const bin = basename(command2).toLowerCase();
  if (bin === "wget") {
    let output2;
    for (let i = 0; i < args.length; i++) {
      const arg = args[i];
      if (arg === "--") break;
      const short = /^-[a-zA-Z]*?O(.*)$/.exec(arg);
      if (short || arg === "--output-document") output2 = short?.[1] || args[++i];
      else if (arg.startsWith("--output-document=")) output2 = arg.slice("--output-document=".length);
    }
    return output2 === "-";
  }
  if (bin !== "curl") return false;
  for (const [i, arg] of args.entries()) {
    if (arg === "--") break;
    if (/^--(?:remote-name(?:-all)?|head)$/.test(arg)) return false;
    if (arg.startsWith("--output=") && arg !== "--output=-") return false;
    const short = /^-[a-zA-Z]*?([oOI])(.*)$/.exec(arg);
    if (short && short[1] !== "o") return false;
    if ((short || arg === "--output") && (short?.[2] || args[i + 1]) !== "-") return false;
  }
  return true;
}
function pythonReadsProgram([command2, ...args]) {
  if (!command2 || !pythonBin.test(basename(command2).toLowerCase())) return false;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "-") return true;
    if (arg === "--") return i + 1 === args.length || args[i + 1] === "-";
    if (/^-[WX]/.test(arg)) {
      if (arg.length === 2 && ++i === args.length) return false;
      continue;
    }
    if (!/^-[bBdEiIOPqRsSuvx]+$/.test(arg)) return false;
  }
  return true;
}
function pythonPipe(script) {
  let fromDownload = false;
  let words = [];
  let word;
  let quote = "";
  for (let i = 0; i <= script.length; i++) {
    const c = script[i] ?? "\n";
    if (c === "\\" && quote !== "'") {
      const next = script[++i];
      if (next !== "\n") word = (word ?? "") + next;
    } else if (quote) {
      if (c === quote) quote = "";
      else word += c;
    } else if (c === '"' || c === "'") {
      quote = c;
      word ??= "";
    } else if (c === "#" && word === void 0) {
      const end = script.indexOf("\n", i);
      i = end < 0 ? script.length - 1 : end - 1;
    } else if ("<>()`".includes(c)) {
      return false;
    } else if (" 	\r\n|;&".includes(c)) {
      if (word !== void 0) words.push(word);
      word = void 0;
      if (" 	\r".includes(c)) continue;
      if (c === "\n" && fromDownload && !words.length) continue;
      if (fromDownload && pythonReadsProgram(words)) return true;
      fromDownload = c === "|" && script[i + 1] !== "|" && stdoutDownload(words);
      words = [];
    } else word = (word ?? "") + c;
  }
  return false;
}
function remoteCodePipe(launch2, args, cmdIndex) {
  const script = launch2.shellCommand ?? args.slice(cmdIndex + 1).join(" ");
  const literal = launch2.shellIndex !== void 0 && /^(?:ba|z|da|k)?sh$/.test(launch2.runner) ? args[launch2.shellIndex] : script;
  const start = script.search(/(?:curl|wget|iwr|invoke-webrequest|invoke-restmethod)\b/i);
  if (start < 0) return false;
  return /\|\s*(?:(?:ba|z|da|k)?sh|iex|invoke-expression)\b/i.test(script.slice(start)) || /eval\s+["']?\$\(\s*(?:curl|wget)\b/i.test(script) || !!literal && literal.includes("|") && pythonPipe(literal);
}

// scanner/src/rules.ts
function hostPathForRules(input) {
  return normalizePosixPath(input).toLowerCase().replace(/^\/private(?=\/(?:etc|tmp|var)(?:\/|$))/, "");
}
var homeReference = /^(~|\$HOME|\$\{(?:env:)?(?:HOME|USERPROFILE|userHome)\}|%USERPROFILE%|\$env:USERPROFILE)$/i;
var profileRoot = /^(?:\/home|(?:[a-z]:)?\/users)\/[^/]+$/i;
function broadDirectory(value, home) {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (/^\/+$/.test(trimmed) || /^[a-z]:[\\/]*$/i.test(trimmed)) return true;
  const v = normalizePosixPath(trimmed);
  return v === "" || v === "/" || /^[a-z]:$/i.test(v) || homeReference.test(v) || home && (process.platform === "win32" ? v.toLowerCase() === normalizePosixPath(home).toLowerCase() : v === normalizePosixPath(home));
}
function sensitiveHostPath(value, home) {
  const trimmed = value.trim();
  if (!trimmed || trimmed.startsWith("-") || /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) return false;
  const lower = hostPathForRules(trimmed);
  const git = /\/(?:\.git-credentials|\.config\/git(?:\/credentials)?)$/.exec(lower);
  if (git) {
    const root = lower.slice(0, git.index);
    if (homeReference.test(root) || home && root === hostPathForRules(home) || profileRoot.test(root)) return true;
  }
  return (
    // A grant to an entire system tree is broader than a project below it.
    /^\/(?:private|var|var\/db)$/.test(lower) || /^\/(?:etc|root|var\/run\/docker\.sock)(?:\/|$)/.test(lower) || /^[a-z]:\/windows\/system32(?:\/|$)/.test(lower) || /(?:^|\/)\.(?:ssh|aws|gnupg|kube)(?:\/|$)/.test(lower) || /(?:^|\/)\.config\/gcloud(?:\/|$)/.test(lower) || /(?:^|\/)\.azure(?:\/|$)/.test(lower)
  );
}
function scopeSeverity(value, home, syntax, { declaredHome, envField, mount } = {}) {
  if (xdgGitPath(value, syntax, envField) || broadDirectory(value, home) || (!mount || /[\\/]/.test(value)) && sensitiveHostPath(value, home) || declaredHome && (broadDirectory(value, declaredHome) || sensitiveHostPath(value, declaredHome))) return "HIGH";
  const raw = value.trim();
  if (!/^(?:[a-z]:[\\/]|[\\/](?![\\/]))/i.test(raw)) return;
  const path6 = normalizePosixPath(raw);
  if (!profileRoot.test(path6) || /[$%{}*?]/.test(path6)) return;
  if (path6.startsWith("/home/") || path6.startsWith("/Users/") || path6[1] === ":") return "WARN";
}
var possibleHome = "This path may expose an entire home directory. Check the path and limit access to a project folder.";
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
var reviewCapabilities = /* @__PURE__ */ new Set(["NET_ADMIN", "SYS_PTRACE", "SYS_MODULE", "SYS_RAWIO", "DAC_READ_SEARCH"]);
function inspectShellAndContainer(command2, args, launchInfo, context, home, add, syntax) {
  const { runner, scriptIndex, shellCommand, inlineIndex } = launchInfo;
  if (isTempOrDownloadsPath(command2, home)) {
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
    if (remoteCodePipe(launchInfo, args, cmdIndex)) {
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
  if (!launchInfo.containerOptions) return;
  let writable = false;
  const imageAccess = [];
  const advice2 = /* @__PURE__ */ new Set();
  const isolation = "Review the container isolation and host access options.";
  for (const option2 of launchInfo.containerOptions) {
    const flag = ".args[" + option2.index + "]";
    const value = ".args[" + option2.valueIndex + "]";
    if (option2.kind === "privileged" || option2.kind === "host-pid" || option2.kind === "cap" && (option2.value === "ALL" || option2.value === "SYS_ADMIN")) {
      const combined = launchInfo.floating && option2.kind === "privileged";
      advice2.add(option2.kind === "privileged" ? "Remove --privileged to reduce host access." : isolation);
      const message = option2.kind === "host-pid" ? "The container shares the host process namespace. Remove --pid=host to isolate process visibility." : option2.kind === "cap" ? "A powerful capability weakens isolation. Remove the broad --cap-add grant." : "Privileged mode weakens host isolation. Remove --privileged and grant only required capabilities.";
      const finding = add(
        "HIGH",
        "DOCKER_PRIVILEGED",
        flag,
        combined ? message + " The image is also unpinned. Pin a reviewed image digest before granting privileges." : message,
        combined ? { riskContext: "UNPINNED_PRIVILEGED" } : void 0
      );
      if (combined) imageAccess.push(finding);
    } else if (option2.kind === "host-network") {
      advice2.add(isolation);
      add(
        "WARN",
        "DOCKER_HOST_NET",
        flag,
        "The container shares the host network. Use an isolated network if possible."
      );
    } else if (option2.kind === "host-ipc") {
      advice2.add(isolation);
      add(
        "WARN",
        "DOCKER_HOST_IPC",
        value,
        "The container requests host shared memory and IPC resources. Use a private IPC namespace."
      );
    } else if (option2.kind === "profile") {
      advice2.add(isolation);
      add(
        "HIGH",
        "DOCKER_SECURITY_PROFILE",
        value,
        "A container security option disables confinement. Keep the default protection or use a reviewed profile."
      );
    } else if (option2.kind === "cap" && reviewCapabilities.has(option2.value)) {
      advice2.add(isolation);
      add(
        "WARN",
        "DOCKER_CAPABILITY",
        value,
        "The container requests " + option2.value + ". Remove this capability unless the server needs it."
      );
    } else if (option2.kind === "device") {
      advice2.add(isolation);
      add(
        "WARN",
        "DOCKER_DEVICE",
        value,
        "The container requests device access. Review the device and restrict the requested permissions."
      );
    } else if (option2.kind === "env-file") {
      add(
        "INFO",
        "DOCKER_ENV_PASSTHROUGH",
        value,
        "An environment file is passed to the container. Review its variables separately. The scanner does not read it."
      );
    } else if (option2.kind === "host-env") {
      add(
        "WARN",
        "DOCKER_ENV_PASSTHROUGH",
        value,
        "Podman requests the entire host environment. Pass only the variables required by the server."
      );
    } else if (option2.kind === "mount") {
      const { source, host, readOnly } = option2;
      const engine = host === "socket";
      if (host && !readOnly) writable = true;
      if (engine) advice2.add("Remove the engine socket mount to limit API access.");
      else if (host) advice2.add(readOnly ? "Narrow read-only host binds to limit disclosure." : "Use :ro or readonly on each writable host bind that needs no writes.");
      const severity = engine ? "HIGH" : scopeSeverity(source, home, syntax, { mount: true });
      if (severity) {
        let message;
        if (severity === "WARN")
          message = possibleHome + (readOnly ? " A read-only bind still allows reads." : " Use a read-only bind if writes are unnecessary.");
        else if (engine) message = "Remove the engine socket mount. A read-only bind can still allow API calls to the engine.";
        else message = readOnly ? "This read-only bind can still disclose sensitive host data. Remove it or narrow the source directory." : "This host bind can expose sensitive data to reads and changes. Narrow it first. Use a read-only bind to limit writes.";
        const finding = add(severity, "DOCKER_PRIVILEGED", value, message);
        if (host && !readOnly) imageAccess.push(finding);
      }
    }
  }
  const approvalAdvice = advice2.size ? " Tool confirmation does not restrict the container process. " + [...advice2].join(" ") : "";
  return { writable, approvalAdvice, imageAccess };
}
function checkServer(server, location, inherited, home, findings, options, { auth, policy, syntax }, locate) {
  const configured = server.env || {};
  const args = server.args || [];
  const command2 = server.command || "";
  let headerArgs;
  const onAssignment = (key, value, index) => {
    if (key === notionHeaders) (headerArgs ??= /* @__PURE__ */ new Map()).set(index, value);
  };
  const context = unwrapEnv(command2, args, configured, inherited, onAssignment);
  const { start, env, host, positions, unresolved } = context;
  const envLocation = (...keys) => {
    const key = keys.find((k) => k !== void 0 && positions.has(k));
    const index = key === void 0 ? context.reset : positions.get(key);
    return index === void 0 ? ".env" : ".args[" + index + "]";
  };
  const launchInfo = command2 && unresolved === void 0 ? launch(context.command, args, start, { onAssignment, syntax }) : { name: "", runner: "", floating: false, offset: 0 };
  const { runner, floating, offset } = launchInfo;
  const requested = requestedName(launchInfo);
  const name = serverName(launchInfo, args);
  const toolArgs = args.slice(offset);
  const add = (severity, rule, field, message, details = {}, member) => {
    const maintenance = rule === "RETIRED" || rule === "UNMAINTAINED";
    const subject = maintenance ? requested : name;
    const target = launchInfo.targetIndex;
    const index = rule === "UNPINNED" ? launchInfo.floatingIndex ?? target : target;
    const source = field || (index === void 0 ? ".command" : ".args");
    const finding = {
      severity,
      rule,
      location: location + field,
      ...locate && { point: locate(source, member ?? (source === ".args" ? index : void 0)) },
      ...known.has(subject) ? { package: subject } : {},
      message,
      ...details
    };
    findings.push(finding);
    return finding;
  };
  if (unresolved !== void 0) {
    add(
      "WARN",
      "ENV_WRAPPER",
      unresolved < 0 ? ".command" : ".args[" + unresolved + "]",
      "Could not identify the command inside env. Review the launch arguments directly."
    );
  }
  if (retired.has(requested))
    add("HIGH", "RETIRED", "", "Archived or retired package. Review a supported replacement.");
  if (requested === notionServer)
    add("WARN", "UNMAINTAINED", "", "Local Notion support ended. Review the hosted alternative.");
  const directReview = checkEndpoints(server, options, add, auth);
  const container = command2 ? inspectShellAndContainer(command2, args, launchInfo, context, home, add, syntax) : void 0;
  const network = networkLaunch(launchInfo, args);
  const notion = name === notionServer;
  const { invalid: invalid2, bridgeReview } = checkArguments(server, env, add, network, options.layout, notion ? headerArgs : void 0);
  const targetReview = directReview ?? bridgeReview;
  let invalidHeaders = invalid2;
  if (notion && Object.hasOwn(configured, notionHeaders)) {
    const checked = checkNotionHeaders(configured[notionHeaders], add, options.layout);
    if (checked.invalid) invalidHeaders = true;
  }
  const serverScope = (value, envField = false) => scopeSeverity(value, home, syntax, { declaredHome: env.HOME, envField });
  const filesystem = name === "@modelcontextprotocol/server-filesystem" && !launchInfo.containerOptions ? filesystemAccess(args, offset, syntax) : void 0;
  const roots = typeof filesystem === "object" && launchInfo.shellCommand === void 0 ? filesystem : void 0;
  const rootModes = new Map(roots?.directories.map((dir) => [dir.index, dir.restricted]));
  const toolLimits = roots ? filesystemToolLimits(policy) : "";
  let broadScope;
  const sensitiveRoots = [];
  if (runner !== "docker" && runner !== "podman") {
    toolArgs.forEach((arg, i) => {
      const a = arg.replace(/^--?[\w.-]+=/, "");
      if (!a || a.startsWith("-") || /^[a-z][a-z0-9+.-]*:\/\//i.test(a)) return;
      const severity = serverScope(a);
      if (severity) {
        const restricted = rootModes.get(offset + i);
        let message = severity === "WARN" ? possibleHome : "A root, home, system or credential path is in scope. Limit access to a dedicated project folder.";
        if (restricted !== void 0) {
          if (broadScope !== "write") broadScope = restricted ? "read" : "write";
          if (!restricted) message += " Use --read-only-dir to limit changes to this root.";
          else if (severity === "WARN") message += " Read-only access can still disclose files.";
          else message = "This broad or sensitive root is read-only. Narrow it to limit disclosure.";
          message += toolLimits;
        }
        const finding = add(severity, "FILESYSTEM_SCOPE", ".args[" + (offset + i) + "]", message);
        if (restricted !== void 0) sensitiveRoots.push(finding);
      }
    });
  }
  let scopeVariable;
  for (const [ek, ev] of Object.entries(env)) {
    if (!scopeEnvKey.test(ek) || !ev.trim()) continue;
    for (const value of splitScopePaths(ev, syntax)) {
      const severity = serverScope(value, !positions.has(ek));
      if (severity && (!scopeVariable || severity === "HIGH")) scopeVariable = { key: ek, severity };
      if (severity === "HIGH") break;
    }
    if (scopeVariable?.severity === "HIGH") break;
  }
  if (scopeVariable) {
    const { key, severity } = scopeVariable;
    const message = severity === "WARN" ? possibleHome : "Directory scope includes a root, home, system or credential path. Restrict the variable to project paths.";
    add(severity, "FILESYSTEM_SCOPE", envLocation(key), message, void 0, key);
  }
  const unrestrictedGit = name === "mcp-server-git" && !optionValue(toolArgs, "--repository") && !optionValue(toolArgs, "-r");
  if (unrestrictedGit)
    add("HIGH", "GIT_SCOPE", ".args", "Set --repository to the intended checkout.");
  if (name === "@playwright/mcp") {
    add(
      "WARN",
      "BROWSER_SCOPE",
      ".args",
      "Review browser tools and plaintext snapshots. Use a dedicated profile. Even --isolated can load cookies via --storage-state."
    );
  }
  if (name === "@modelcontextprotocol/server-memory" && !(env.MEMORY_FILE_PATH ?? host.MEMORY_FILE_PATH)?.trim())
    add(
      "HIGH",
      "MEMORY_PATH",
      envLocation("MEMORY_FILE_PATH"),
      "Set MEMORY_FILE_PATH to a private absolute path. Relative paths resolve from the server directory."
    );
  checkTransport(args, offset, launchInfo, network, context, envLocation, add, bridgeReview);
  if (targetReview?.transportFinding) {
    const { transport, transportFinding, urlSecret, related } = targetReview;
    const addresses = [transportFinding];
    if (urlSecret) {
      if (transport === "unverified") related.push(urlSecret);
      else addresses.push(urlSecret);
    }
    options.causes?.push({ action: transport === "unverified" ? "VERIFY_TLS" : "SECURE_URL", addresses, related });
  }
  let unrestricted = launchInfo.denoAllIndex ?? -1;
  let broad = launchInfo.denoWriteIndex ?? -1;
  const capabilities = [];
  args.forEach((arg, i) => {
    if (i < offset && i !== launchInfo.denoAllIndex && i !== launchInfo.denoWriteIndex) return;
    const flag = arg.toLowerCase();
    if (i === launchInfo.denoAllIndex || ["--dangerously-skip-permissions", "--no-sandbox", "--unsafe"].includes(flag)) {
      if (unrestricted < 0) unrestricted = i;
    } else if (i === launchInfo.denoWriteIndex || flag === "--allow-private-ips" || runner !== "deno" && flag === "--allow-write") {
      if (broad < 0) broad = i;
    } else return;
    if (options.observe) capabilities.push(i);
  });
  let denoGrant;
  if (unrestricted !== -1 || broad !== -1) {
    const index = unrestricted !== -1 ? unrestricted : broad;
    const grant = add(
      unrestricted !== -1 ? "HIGH" : "WARN",
      "UNSAFE_CAPABILITY",
      ".args[" + index + "]",
      unrestricted !== -1 ? "Unrestricted runtime permission or sandbox override. Restore isolation and grant only required access." : "Broad network or write capability. Restrict access to the required destinations or directories."
    );
    if (index === launchInfo.denoAllIndex || index === launchInfo.denoWriteIndex) denoGrant = grant;
  }
  let writeAccess;
  if (roots?.writable.size && launchInfo.floatingIndex === launchInfo.targetIndex)
    writeAccess = "a filesystem directory without a read-only restriction";
  const approval = checkApprovals(server, policy, add, roots?.directories.length ? {
    broad: broadScope,
    writable: roots.writable.size > 0,
    protected: roots.protectedRoots.size > 0,
    possibleHome: sensitiveRoots.some((f) => f.severity === "WARN")
  } : void 0, container?.approvalAdvice);
  checkProxy(launchInfo, network, context, args, options, envLocation, add);
  const rootLinks = approval ? [approval] : [];
  if (floating) {
    if (launchInfo.denoWrites) writeAccess = "Deno write permission";
    if (container?.writable)
      writeAccess = "a host bind mount without a read-only restriction";
    const message = "Pin the runner package or image to an exact version.";
    const pin2 = add(
      "WARN",
      "UNPINNED",
      ".args",
      writeAccess ? message + " This launch also requests " + writeAccess + ". Limit writes to required paths." : message,
      writeAccess ? { riskContext: "UNPINNED_WRITE" } : void 0
    );
    if (container?.imageAccess.length)
      options.causes?.push({ action: "PIN_IMAGE", addresses: [pin2], related: container.imageAccess });
    else if (denoGrant && launchInfo.denoWrites)
      options.causes?.push({ action: "LIMIT_DENO_WRITE", addresses: [denoGrant], related: [pin2] });
    else if (broadScope === "write" && writeAccess && launchInfo.floatingIndex === launchInfo.targetIndex)
      rootLinks.push(pin2);
  }
  if (sensitiveRoots.length)
    options.causes?.push({ action: "NARROW_ROOTS", addresses: sensitiveRoots, related: rootLinks });
  if (name === "mcp-server-fetch" && !toolArgs.includes("--no-readability-js"))
    add(
      "WARN",
      "RUNTIME_INSTALL",
      ".args",
      "HTML parsing may launch npm install. Review --no-readability-js."
    );
  checkEnvironment(configured, env, args, command2, add, options.layout);
  return { launch: launchInfo, context, capabilities, unrestrictedGit, network, syntax, filesystem, targetReview, invalidHeaders };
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

// scanner/src/npm-lock.ts
var import_satisfies = __toESM(require_satisfies());
function numericVersion(raw) {
  if (typeof raw !== "string" || !/^v?(?:0|[1-9]\d{0,8})(?:\.(?:0|[1-9]\d{0,8})){2}$/.test(raw)) return null;
  return raw.replace(/^v/, "");
}
function lockPackage(lock, key, name, alias) {
  if (!Object.hasOwn(lock, key)) return { status: "MISSING", message: alias ? "No top-level entry for the requested alias. Check its installation name." : "No matching top-level entry. Select the lockfile for this project." };
  const record = lock[key];
  if (!isMap2(record) || record.link)
    return { status: "UNSUPPORTED", message: "A link or invalid record cannot establish a registry package." };
  if ((alias || record.name !== void 0) && record.name !== name)
    return { status: "UNSUPPORTED", message: "The entry does not identify the requested registry package." };
  const version = numericVersion(record.version);
  if (!version) return { status: "UNKNOWN_VERSION", message: "The lock entry lacks a comparable exact version." };
  const tarball = "https://registry.npmjs.org/" + name + "/-/" + name.split("/").pop() + "-" + version + ".tgz";
  if (record.resolved !== void 0 && record.resolved !== tarball)
    return { status: "UNSUPPORTED", message: "The lock entry has an unsupported source. Verify its registry." };
  return { name, version, record };
}
function dependency(install, raw) {
  if (install.length > 214 || !/^(?:@[a-zA-Z0-9-][\w.-]*\/)?[a-zA-Z0-9-][\w.-]*$/.test(install) || typeof raw !== "string" || !raw.trim() || raw.length > 512) return;
  const spec = npmSpec(install + "@" + raw, 0, true);
  if (!spec || !spec.version || spec.version.split("||").some((part) => !part.trim())) return;
  return spec;
}
function nearest(lock, parent, install) {
  const suffix = "node_modules/" + install;
  while (parent) {
    const key = parent + "/" + suffix;
    if (Object.hasOwn(lock, key)) return key;
    const end = parent.lastIndexOf("/node_modules/");
    if (end < 0) break;
    parent = parent.slice(0, end);
  }
  return suffix;
}
function consistentRoot(lock, install, root) {
  const project = lock[""];
  if (project === void 0) return true;
  if (!isMap2(project)) return false;
  for (const field of ["optionalDependencies", "dependencies", "devDependencies"]) {
    const deps = project[field];
    if (deps === void 0) continue;
    if (!isMap2(deps)) return false;
    if (!Object.hasOwn(deps, install)) continue;
    const spec = dependency(install, deps[install]);
    return spec?.name === root.name && (0, import_satisfies.default)(root.version, spec.version);
  }
  return true;
}
var maxDepth = 16;
var reviewLimit = {
  status: "LIMIT",
  message: "Dependency review reached its limit. Review remaining paths separately."
};
var DependencyScan = class {
  constructor(lock) {
    this.lock = lock;
  }
  lock;
  remaining = 5e4;
  trace(install, root, match) {
    if (--this.remaining < 0) return reviewLimit;
    if (!consistentRoot(this.lock, install, root))
      return { status: "UNLINKED", message: "Check the project dependency source and range against the top-level entry." };
    const key = "node_modules/" + install;
    const seen = /* @__PURE__ */ new Set([key]);
    const queue = [{ key, record: root.record, steps: [] }];
    let incomplete2 = false, limited = false;
    for (const parent of queue) {
      for (const field of ["dependencies", "optionalDependencies"]) {
        const deps = parent.record[field];
        if (deps === void 0) continue;
        const optional = parent.record.optionalDependencies;
        if (!isMap2(deps) || optional !== void 0 && !isMap2(optional)) {
          incomplete2 = true;
          continue;
        }
        let index = 0;
        for (const name in deps) {
          if (!Object.hasOwn(deps, name)) continue;
          if (--this.remaining < 0) return reviewLimit;
          index++;
          if (field === "dependencies" && optional && Object.hasOwn(optional, name)) continue;
          if (parent.steps.length >= maxDepth) {
            limited = true;
            break;
          }
          const spec = dependency(name, deps[name]);
          if (!spec) {
            incomplete2 = true;
            continue;
          }
          const key2 = nearest(this.lock, parent.key, name);
          const child = lockPackage(this.lock, key2, spec.name, spec.alias);
          if ("status" in child || !(0, import_satisfies.default)(child.version, spec.version)) {
            incomplete2 = true;
            continue;
          }
          if (seen.has(key2)) continue;
          seen.add(key2);
          const steps = [...parent.steps, field + "[" + index + "]"];
          match(child, steps);
          queue.push({ key: key2, record: child.record, steps });
        }
      }
    }
    if (limited) return reviewLimit;
    if (incomplete2) return {
      status: "INCOMPLETE",
      message: "Some dependency paths could not be verified. Check missing or incompatible records."
    };
    return {
      status: "TRACED",
      message: install === root.name ? "The requested version matches the top-level entry. Verify which copy the launcher uses." : "The alias entry matches the requested package and version. Verify which copy the launcher uses."
    };
  }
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
  const doc = readLocalJson(file, lines, "index");
  if (!isMap2(doc) || doc.lockfileVersion !== 2 && doc.lockfileVersion !== 3 || !isMap2(doc.packages))
    inputError("INVALID_LOCKFILE");
  return doc.packages;
}
function compare2(a, b) {
  const [x, y, z] = a.split(".").map(Number);
  const [u, v, w] = b.split(".").map(Number);
  return x - u || y - v || z - w;
}
function affected(version, advisory) {
  return advisory.ranges.some((range) => (range.introduced === "0" || compare2(version, range.introduced) >= 0) && (range.fixed ? compare2(version, range.fixed) < 0 : range.last_affected && compare2(version, range.last_affected) <= 0));
}
function lockedEvidence(lock, pkg) {
  const absent = (status) => ({ status, version: null, integrity: null });
  if (lock === void 0) return absent("NOT_PROVIDED");
  if (lock === null) return absent("INVALID");
  if (!pkg) return absent("UNSUPPORTED");
  if ("status" in pkg) return absent(pkg.status);
  const sri = pkg.record.integrity;
  const integrity = sri === void 0 ? "MISSING" : typeof sri === "string" && /^(?:sha512-[A-Za-z0-9+/]{86}==|sha1-[A-Za-z0-9+/]{27}=)$/.test(sri) ? "RECORDED" : "UNRECOGNIZED";
  return { version: pkg.version, integrity, status: "NO_DATA" };
}
function advisoryAdvice(entry, inConfig, inLock) {
  if (inConfig && inLock) return entry.conflict ? "Both versions are affected and differ. Update the request and reconcile the lockfile." : "Update the request and refresh the lockfile together. Verify which copy the launcher uses.";
  if (inConfig) return entry.conflict ? "Update the launch request first. The different locked version does not override it." : "Review the advisory and update the launch request.";
  return entry.conflict ? "Lockfile only. The request specifies a different version. Verify the selected project and update its affected dependency." : "Lockfile only. Resolve the launch version before deciding which request or dependency to update.";
}
function reviewDependencies(scan, spec, root, entry, findings, { lines, causes }) {
  const unlinked = (message) => ({ status: "UNLINKED", message });
  if ("status" in root) return unlinked(root.message);
  if (known.get(spec.name) !== "npm") return unlinked("This package name is known in a different ecosystem.");
  if (entry.conflict) return unlinked("Reconcile the requested and locked versions before attributing dependencies.");
  if (!entry.declared.version) return unlinked("Confirm an exact launch version before attributing dependencies.");
  const reported = /* @__PURE__ */ new Set();
  return scan.trace(spec.alias ?? spec.name, root, (child, steps) => {
    const start = findings.length;
    for (const advisory of advisories_default.advisories) {
      if (advisory.ecosystem !== "npm" || advisory.name !== child.name || !affected(child.version, advisory)) continue;
      const { id, cve } = advisory;
      const key = id + "@" + child.version;
      if (reported.has(key)) continue;
      reported.add(key);
      const dependencyPath = [spec.name + "@" + root.version, ...steps, advisory.name + "@" + child.version];
      findings.push({
        severity: "WARN",
        rule: "PACKAGE_ADVISORY",
        location: entry.location,
        package: advisory.name,
        advisory: id,
        dependencyPath,
        ...lines && { point: lines.get(child.record, "version") },
        message: id + " (" + cve + ") matches a locked npm dependency via " + dependencyPath.join(" -> ") + ". Review the parent requirement and update the affected dependency. Verify which copy the launcher uses."
      });
    }
    if (findings.length - start > 1)
      causes?.push({ action: "UPDATE_DEPENDENCY", addresses: findings.slice(start), related: [] });
  });
}
function recordMatch(evidence, id) {
  evidence.status = "MATCH";
  evidence.advisories ??= [];
  evidence.advisories.push(id);
}
function assess(spec, location, review, findings, locate) {
  const { snapshot, lock, lines, dependencies, causes } = review;
  const name = spec?.name ?? null;
  const ecosystem = spec?.ecosystem ?? null;
  const version = numericVersion(spec?.version);
  const declared = { version, status: !name ? "UNSUPPORTED" : version ? "NO_DATA" : "UNKNOWN_VERSION" };
  const lockKey = spec?.ecosystem === "npm" ? "node_modules/" + (spec.alias ?? spec.name) : void 0;
  const root = lock && lockKey && spec ? lockPackage(lock, lockKey, spec.name, spec.alias) : void 0;
  const locked = lockedEvidence(lock, root);
  const conflict = Boolean(version && locked.version && version !== locked.version);
  const entry = { location, ecosystem, package: name, declared, locked, conflict };
  if (!name) return entry;
  if (snapshot.status === "INVALID") {
    for (const evidence of [declared, locked]) if (evidence.version) evidence.status = "INVALID";
    return entry;
  }
  const records = advisories_default.advisories.filter((a) => a.ecosystem === ecosystem && a.name === name);
  for (const evidence of [declared, locked]) {
    if (records.length && evidence.version) evidence.status = snapshot.status === "EXPIRED" ? "EXPIRED" : "NO_MATCH";
  }
  const requested = [];
  const lockOnly = [];
  for (const advisory of records) {
    const inConfig = declared.version !== null && affected(declared.version, advisory);
    const inLock = locked.version !== null && affected(locked.version, advisory);
    if (!inConfig && !inLock) continue;
    if (inConfig) recordMatch(declared, advisory.id);
    if (inLock) recordMatch(locked, advisory.id);
    const sources = [
      inConfig && "declared " + declared.version,
      inLock && "locked " + locked.version
    ].filter(Boolean).join(" and ");
    const { id, cve, severity } = advisory;
    const finding = {
      severity: inConfig && (severity === "CRITICAL" || severity === "HIGH") ? "HIGH" : "WARN",
      rule: "PACKAGE_ADVISORY",
      location,
      package: name,
      advisory: id,
      ...locate && { point: inConfig ? locate(".args", spec?.index) : lines?.get(lockKey && lock?.[lockKey], "version") },
      message: id + " (" + cve + ") matches " + ecosystem + " " + name + " (" + sources + "). " + advisoryAdvice(entry, inConfig, inLock)
    };
    findings.push(finding);
    if (inConfig) requested.push(finding);
    else lockOnly.push(finding);
  }
  if (requested.length > 1) causes?.push({ action: "UPDATE_REQUEST", addresses: requested, related: [] });
  if (lockOnly.length > 1) causes?.push({ action: "UPDATE_LOCK", addresses: lockOnly, related: [] });
  if (root && spec && dependencies)
    entry.dependencyReview = reviewDependencies(dependencies, spec, root, entry, findings, review);
  return entry;
}
function supplyScan(inputs, causes) {
  const review = { ...inputs, causes, dependencies: inputs.lock ? new DependencyScan(inputs.lock) : void 0 };
  const entries = [];
  function check(launch2, location, findings, locate) {
    const seen = /* @__PURE__ */ new Set();
    for (const spec of launch2.packages ?? []) {
      if (!known.has(spec.name)) continue;
      const key = JSON.stringify([spec.name, numericVersion(spec.version), inputs.lock && spec.alias]);
      if (seen.has(key)) continue;
      seen.add(key);
      entries.push(assess(spec, location, review, findings, locate));
    }
    if (!seen.size) entries.push(assess(void 0, location, review, findings));
  }
  return { entries, check };
}

// scanner/src/inspect.ts
function normalizeServerEntry(raw) {
  if (!isMap2(raw)) return null;
  if (isMap2(raw.command) && typeof raw.command.path === "string") {
    return {
      ...raw,
      command: raw.command.path,
      args: raw.command.args ?? raw.args,
      env: raw.command.env ?? raw.env
    };
  }
  if (isMap2(raw.transport)) {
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
  return isMap2(value) && Object.values(value).every((item) => typeof item === "string");
}
function isForwardedVariable(value) {
  if (typeof value === "string") return Boolean(value.trim());
  return isMap2(value) && typeof value.name === "string" && Boolean(value.name.trim()) && (value.source === "local" || value.source === "remote");
}
function normalizeCodex(raw) {
  if (!isMap2(raw) || raw.command === void 0 === (raw.url === void 0)) return null;
  if (raw.enabled !== void 0 && typeof raw.enabled !== "boolean") return null;
  if (raw.env_vars !== void 0 && (!Array.isArray(raw.env_vars) || !raw.env_vars.every(isForwardedVariable))) return null;
  return {
    command: raw.command,
    args: raw.args,
    env: raw.env,
    url: raw.url,
    headers: raw.http_headers,
    enabled: raw.enabled
  };
}
function remoteAuth(raw, client2, prefix) {
  const cliOAuth = client2 === "Gemini CLI" || client2 === "Qwen Code";
  if (!isMap2(raw) || !cliOAuth && client2 !== "Codex" && client2 !== "LibreChat" && client2 !== "OpenCode") return;
  if (client2 === "OpenCode" && (raw.type !== "remote" || raw.oauth === false)) return;
  if (client2 !== "Codex" && !(typeof raw.url === "string" && raw.url.trim()) && !(cliOAuth && typeof raw.httpUrl === "string" && raw.httpUrl.trim())) return;
  const auth = { client: client2 };
  if (client2 === "Codex") {
    if (typeof raw.bearer_token_env_var === "string") auth.bearerTokenEnvVar = raw.bearer_token_env_var;
    else if (raw.bearer_token_env_var !== void 0) auth.invalid = true;
    if (isStringMap(raw.env_http_headers)) auth.envHttpHeaders = raw.env_http_headers;
    else if (raw.env_http_headers !== void 0) auth.invalid = true;
  }
  if (isMap2(raw.oauth)) {
    const camelCase = cliOAuth || client2 === "OpenCode" && prefix === "mcp";
    const secretKey = camelCase ? "clientSecret" : "client_secret";
    const secret = raw.oauth[secretKey];
    if (typeof secret === "string") auth.clientSecret = { key: secretKey, value: secret };
    else if (secret !== void 0) auth.invalid = true;
    if (cliOAuth || client2 === "LibreChat") {
      const keys = cliOAuth ? ["authorizationUrl", "tokenUrl"] : ["authorization_url", "token_url"];
      auth.endpoints = [];
      for (const key of keys) {
        const value = raw.oauth[key];
        if (typeof value === "string") auth.endpoints.push({ key, value });
        else if (value !== void 0) auth.invalid = true;
      }
    }
  } else if (raw.oauth !== void 0) auth.invalid = true;
  if (client2 !== "LibreChat") return auth;
  if (isMap2(raw.apiKey)) {
    if (raw.apiKey.source === "admin") {
      if (typeof raw.apiKey.key === "string") {
        const mode = raw.apiKey.authorization_type;
        auth.adminKey = { value: raw.apiKey.key, header: mode === "basic" || mode === "bearer" || mode === "custom" };
      } else if (raw.apiKey.key !== void 0) auth.invalid = true;
    }
  } else if (raw.apiKey !== void 0) auth.invalid = true;
  if (isMap2(raw.oauth_headers)) {
    const headers = /* @__PURE__ */ Object.create(null);
    for (const [key, value] of Object.entries(raw.oauth_headers)) {
      if (typeof value === "string") headers[key] = value;
      else auth.invalid = true;
    }
    auth.oauthHeaders = headers;
  } else if (raw.oauth_headers !== void 0) auth.invalid = true;
  auth.customUserVars = raw.customUserVars;
  return auth;
}
function isServer(value) {
  if (!isMap2(value)) return false;
  const endpoints = [value.command, value.url, value.serverUrl, value.httpUrl];
  return endpoints.every((v) => v === void 0 || typeof v === "string") && endpoints.some((v) => typeof v === "string" && v.trim().length > 0) && (value.args === void 0 || Array.isArray(value.args) && value.args.every((a) => typeof a === "string")) && (value.env === void 0 || isStringMap(value.env)) && (value.headers === void 0 || isStringMap(value.headers));
}
function inspect(doc, source, host = {}, home = "", options = {}) {
  const findings = [];
  let servers = 0;
  let invalid2 = 0;
  let matchedContainer = false;
  let incomplete2;
  const supply = options.supplyChain && supplyScan(options.supplyChain, options.causes);
  const inventory = options.inventory ? [] : void 0;
  const origin = options.origin ?? { client: null, scope: "unknown" };
  const continueImport = options.layout === "continue";
  const sharedMcp = options.layout === "shared-mcp";
  const commonFile = options.layout === "opencode" && !origin.client && isMap2(doc) && !Object.hasOwn(doc, "mcp");
  const selection = options.layout === "standard" || continueImport || sharedMcp || commonFile ? void 0 : options.layout;
  const client2 = selection === "llama-server" ? llamaServer : origin.client;
  const codex = client2 === "Codex";
  const scanList = (list, prefix, scope = origin.scope, project, container = prefix, array = false, encoded) => {
    matchedContainer = true;
    if (!isMap2(list) && !Array.isArray(list)) {
      invalid2++;
      return;
    }
    if (prefix !== "experimental.modelContextProtocolServers" && Array.isArray(list) !== array) {
      invalid2++;
      return;
    }
    const groupLayout = client2 === "Continue" && (prefix === "mcpServers" || project !== void 0 || prefix === "server") ? "continue" : selection;
    const portable = sharedMcp && list === doc || client2 === "Claude Code" && project !== void 0;
    const syntax = pathSyntax(origin, options.layout, portable ? "mcpServers" : container);
    Object.entries(list).forEach(([key, entry], index) => {
      const layout = entryLayout(groupLayout, prefix, entry);
      const checks = layout === options.layout ? options : { ...options, layout };
      if (layout === "extensions" && isMap2(entry) && typeof entry.type === "string" && ["builtin", "platform", "frontend", "inline_python"].includes(entry.type)) return;
      const server = codex ? normalizeCodex(entry) : layout && isMap2(entry) ? profileServer(entry, layout) : normalizeServerEntry(entry);
      if (!isServer(server)) {
        invalid2++;
        return;
      }
      const profile = codex || prefix === "mcpServers" ? client2 ?? origin.clientHint : void 0;
      const auth = remoteAuth(entry, layout === "opencode" ? "OpenCode" : profile, prefix);
      if (auth?.invalid) {
        invalid2++;
        if (codex) return;
      }
      const policy = toolPolicy(entry, profile);
      if (policy?.invalid) invalid2++;
      const location = source + " " + prefix + "[" + (index + 1) + "]";
      servers++;
      const before = findings.length;
      const lines = options.lines;
      const locate = lines && (encoded ? () => lines.get(encoded.parent, encoded.key) : serverLocator(lines, list, key, entry, codex, layout));
      const evidence = checkServer(server, location, host, home, findings, checks, { auth, policy, syntax }, locate);
      const { launch: launch2 } = evidence;
      if (evidence.invalidHeaders) invalid2++;
      if (hasMaskedCredentials(server, evidence.network, layout)) incomplete2 = "REDACTED_VALUE";
      if (options.observe && isMap2(entry)) {
        options.observe({
          server,
          ...evidence,
          policy,
          raw: entry,
          location,
          locate,
          project,
          origin: { client: client2, scope },
          container: project === void 0 ? container : "projects.mcpServers"
        });
      }
      supply?.check(launch2, location, findings, locate);
      if (locate) {
        for (let i = before; i < findings.length; i++)
          if (!findings[i].point) inputError("UNKNOWN_LOCATION");
      }
      if (inventory)
        inventory.push(inventoryEntry(server, launch2, location, { client: client2, scope }, findings.length - before, policy?.summary));
    });
  };
  if (selection) {
    const result = selectServers(doc, selection, (list, label, array, encoded) => scanList(list, label, origin.scope, void 0, label, array, encoded));
    if (result === "unresolved") incomplete2 = "UNRESOLVED_REFERENCE";
  } else if (!isMap2(doc)) inputError("INVALID_CONFIG");
  else if (codex) {
    if (Object.hasOwn(doc, "mcp_servers")) scanList(doc.mcp_servers, "mcp_servers");
  } else {
    const container = (key) => Object.hasOwn(doc, key) && !(sharedMcp && isProjectServer(doc[key]));
    for (const key of ["mcpServers", "servers", "managedMcpServers", "context_servers"]) {
      if (container(key)) {
        const array = key === "mcpServers" && origin.client === "Continue" && Array.isArray(doc[key]);
        scanList(doc[key], key, key === "managedMcpServers" ? "managed" : origin.scope, void 0, key, array);
      }
    }
    const mcp = doc.mcp;
    const nested = isMap2(mcp) && Object.hasOwn(mcp, "servers");
    if (nested) scanList(mcp.servers, "mcp.servers");
    if (container("mcp.servers")) {
      scanList(doc["mcp.servers"], nested ? '["mcp.servers"]' : "mcp.servers", origin.scope, void 0, '["mcp.servers"]');
    }
    if (isMap2(doc.experimental) && Object.hasOwn(doc.experimental, "modelContextProtocolServers")) {
      scanList(doc.experimental.modelContextProtocolServers, "experimental.modelContextProtocolServers");
    }
    if (isMap2(doc.projects))
      Object.entries(doc.projects).forEach(([key, project], i) => {
        if (isMap2(project) && Object.hasOwn(project, "mcpServers"))
          scanList(project.mcpServers, "projects[" + (i + 1) + "].mcpServers", "project", key);
      });
    if (sharedMcp && !matchedContainer && Object.values(doc).some(isProjectServer))
      scanList(doc, "servers");
    if (continueImport && !matchedContainer && (Object.hasOwn(doc, "command") || Object.hasOwn(doc, "url")))
      scanList([doc], "server", origin.scope, void 0, "server", true);
  }
  return {
    findings,
    servers,
    invalid: invalid2,
    matchedContainer,
    ...incomplete2 && { incomplete: incomplete2 },
    ...inventory && { inventory },
    ...supply && { entries: supply.entries }
  };
}

// scanner/src/client-info.ts
var command = "node scanner/check-mcp-posture.mjs";
function settings(profile) {
  switch (profile.id) {
    case "codex":
      return "TOML mcp_servers. CODEX_HOME can override the user directory.";
    case "claude-code":
      return "mcpServers, managedMcpServers or projects with mcpServers.";
    case "vscode":
      return "servers in mcp.json or mcp.servers in settings.json. Profiles can be inactive.";
    case "zed":
      return "context_servers in settings.json.";
    case "cline":
      return "mcpServers. CLINE_MCP_SETTINGS_PATH can override the CLI file.";
    case "copilot-cli":
      return "mcpServers in the user file. COPILOT_HOME can override the user directory.\nProject files accept mcpServers or a bare map of server names to settings. The scanner does not search parent directories.";
    case "continue":
      return "JSON or YAML MCP settings. CONTINUE_GLOBAL_DIR can override the user directory.";
    case "qwenpaw":
      return "YAML cards with protocol mcp and endpoint. QWENPAW_WORKING_DIR or an existing ~/.copaw takes precedence.";
  }
  switch (profile.layout) {
    case "map":
      return "A bare map of server names to settings.";
    case "single":
      return "One server object with a command or URL.";
    case "wrapped-map":
      return "A bare server map or mcpServers.";
    case "either":
      return "servers or mcpServers.";
    case "amp.mcpServers":
      return 'The literal key "amp.mcpServers".';
    case "settings.mcp.servers[]":
      return "Custom servers in settings.mcp.servers[]. Built-in tools and OAuth state are outside the check.";
    case "extensions":
      return "MCP entries in the YAML extensions map. Built-in tools are skipped.";
    case "opencode":
      return "mcp or mcp.servers.";
    case "note-gen":
      return 'The literal key "mcp.servers" (array) or mcpServers.';
    case "nomi":
      return "An array of servers or mcpServers. Encrypted values remain opaque.";
    default:
      return profile.layout;
  }
}
function clientInfo(profile, platform) {
  const { name, id, paths, input } = profile;
  const lines = [name + " (" + id + ") | " + discoveryMode(profile), ""];
  if (input !== void 0) {
    lines.push(
      input,
      "Keep the JSON private. Do not supply an app database or account credentials."
    );
  } else {
    if (typeof paths === "string") {
      lines.push(
        "Run from the project containing ./" + paths + ". No extra setup is needed.",
        "The file is checked once. Its name cannot identify which apps use it.",
        "Expected settings \u2014 " + settings(profile)
      );
    } else if (profile.layout === "llama-cpp") {
      lines.push(
        "Discovery requires a file path in the scanner environment.",
        "  LLAMA_ARG_MCP_SERVERS_CONFIG  Server-side mcpServers JSON",
        "  LLAMA_ARG_UI_CONFIG_FILE      Web UI defaults",
        "Personal browser settings are outside discovery. You can also select a Web UI JSON export."
      );
    } else {
      lines.push(
        "Default locations on " + platform + " (~ is home, . is the current project)",
        ...defaultLocations(platform, name).map((file) => "  " + file),
        "Expected settings \u2014 " + settings(profile)
      );
    }
    lines.push("", "Check all discoverable settings", "  " + command + " --inventory");
  }
  lines.push(
    "",
    "Check one file (replace FILE with its path)",
    "  " + command + " --client " + id + " --path FILE --inventory"
  );
  if (input !== void 0)
    lines.push(
      "",
      "For repeat scans, save ~/.mcp-security-audit/clients/" + id + ".json and refresh it after changes.",
      "  " + command + " --inventory"
    );
  lines.push("", "The report covers declarations in the input. It cannot confirm what is running.");
  return lines.join("\n");
}

// scanner/src/priorities.ts
var advice = {
  SECURE_URL: "Use an encrypted endpoint (HTTPS or WSS) before sending credentials.",
  VERIFY_TLS: "Restore certificate verification for the bridge upstream before forwarding credentials.",
  NARROW_ROOTS: "Replace broad or sensitive filesystem roots with dedicated project directories.",
  PIN_IMAGE: "Pin a reviewed image digest to control which image receives host access. Restrict host permissions separately.",
  LIMIT_DENO_WRITE: "Remove broad Deno write grants and allow only required paths. Pin the launch target separately.",
  UPDATE_REQUEST: "Update the requested version to address the listed advisories together. Refresh any affected lock entry separately.",
  UPDATE_LOCK: "Check which version runs. Update the selected lock entry to address the listed advisories together.",
  UPDATE_DEPENDENCY: "Review the parent requirement and update this locked dependency for the listed advisories.",
  REVIEW_HEADER: "Review the changed credential mapping before accepting the tool definition. Remove unnecessary header forwarding."
};
function guidance({ action, addresses, related }) {
  let message = advice[action];
  if (action === "UPDATE_REQUEST" || action === "UPDATE_LOCK" || action === "UPDATE_DEPENDENCY")
    message = addresses[0].package + " \u2014 " + message;
  if (action === "SECURE_URL" && addresses.length > 1)
    message += " Remove embedded credentials from the URL.";
  if (action === "SECURE_URL" || action === "VERIFY_TLS") {
    if (related.some((f) => f.rule === "ARG_SECRET" || f.rule === "REMOTE_SECRET"))
      message += " Move exposed credentials out of settings or arguments separately.";
    if (related.some((f) => f.rule === "NEW_SERVER"))
      message += " Check the new recipient before accepting the baseline change.";
  }
  if (action === "NARROW_ROOTS") {
    if (addresses.some((f) => f.severity === "WARN"))
      message = "Check whether the roots include an entire home directory. Limit access to dedicated project directories.";
    if (related.some((f) => f.rule === "AUTO_APPROVE")) message += " Review automatic approvals separately.";
    if (related.some((f) => f.rule === "UNPINNED")) message += " Restrict writes and pin the launch target separately.";
  }
  return message;
}
function rankPriorities(causes, findings) {
  if (!causes.length) return [];
  const positions = new Map(findings.map((f, i) => [f, i + 1]));
  const numbers = (items) => items.map((f) => positions.get(f));
  return causes.flatMap((cause) => {
    const direct2 = [...new Set(cause.addresses)].filter((f) => positions.has(f));
    const linked = [...new Set(cause.related)].filter((f) => positions.has(f) && !direct2.includes(f));
    if (!direct2.length || direct2.length + linked.length < 2) return [];
    const action = cause.action;
    const message = guidance({ action, addresses: direct2, related: linked });
    const group = { action, location: direct2[0].location, message, addresses: numbers(direct2), related: numbers(linked) };
    return [{ group, high: direct2.filter((f) => f.severity === "HIGH").length }];
  }).sort((a, b) => b.high - a.high || b.group.addresses.length - a.group.addresses.length || b.group.related.length - a.group.related.length || a.group.addresses[0] - b.group.addresses[0]).map((item) => item.group);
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
function statusOf({ servers, errors, coverage, toolLists, files }) {
  if (toolLists) return errors.length ? files ? "PARTIAL" : "ERROR" : "COMPLETE";
  const inspected = servers > 0 || coverage.empty.length > 0;
  if (errors.length) return inspected ? "PARTIAL" : "ERROR";
  if (coverage.limits.length) return "PARTIAL";
  if (coverage.unsupported.length) return inspected ? "PARTIAL" : "UNSUPPORTED";
  if (servers) return "COMPLETE";
  return inspected ? "NO_SERVERS" : "NO_INPUTS";
}
function finish(scan) {
  const { causes, ...fields } = scan;
  const priorities = rankPriorities(causes, scan.findings);
  return {
    schemaVersion: 1,
    ...fields,
    ...priorities.length && { priorities },
    coverage: { status: statusOf(scan), ...scan.coverage }
  };
}
function exitCode(report) {
  return report.errors.length ? 2 : report.counts.HIGH ? 1 : 0;
}
function render(report) {
  const { files, servers, counts, errors, findings, coverage, toolLists } = report;
  const entries = toolLists ? toolLists.tools + (toolLists.tools === 1 ? " tool" : " tools") : servers + (servers === 1 ? " server" : " servers");
  const status = toolLists && coverage.status === "ERROR" ? "No usable current tool list." : statuses[coverage.status];
  const output2 = [
    toolLists ? "MCP posture | offline tool list review" : "MCP posture | offline configuration review",
    files + (files === 1 ? " file, " : " files, ") + entries + " | HIGH " + counts.HIGH + "  WARN " + counts.WARN + "  INFO " + counts.INFO,
    "Coverage: " + coverage.status + " | " + status
  ];
  const delta = toolLists?.comparison;
  if (delta) output2.push("[TOOL COMPARISON] " + delta.status + (delta.status === "COMPARED" ? " | added=" + delta.added + " changed=" + delta.changed + " removed=" + delta.removed : ""));
  for (const e of errors) output2.push("[ERROR] " + e.source + " | " + e.message);
  for (const source of coverage.unsupported) output2.push("[UNSUPPORTED] " + source + " | No recognized MCP server list.");
  for (const source of coverage.empty) output2.push("[EMPTY] " + source + " | Empty server list.");
  for (const { source, code } of coverage.limits) {
    output2.push("[" + code + "] " + source + " | Scan omitted subdirectories separately with --workspace.");
  }
  if (report.priorities) {
    const labels = (ids) => [...new Set(ids.map((id) => findings[id - 1].rule))].join(", ");
    output2.push("Shared actions for observed findings. Review other HIGH findings separately.");
    for (const [i, group] of report.priorities.slice(0, 5).entries()) {
      output2.push(
        "[PRIORITY " + (i + 1) + "] " + group.location + " | " + group.message,
        "  Addresses " + group.addresses.length + " (" + labels(group.addresses) + ")" + (group.related.length ? " | Related " + group.related.length + " (" + labels(group.related) + ")" : "")
      );
    }
    if (report.priorities.length > 5) output2.push("See --json for all shared actions.");
  }
  for (const entry of report.inventory ?? []) {
    const { location, client: client2, scope, transport, runner, declaredVersion, enabled, findingCount } = entry;
    const target = entry.package && declaredVersion ? entry.package + "@" + declaredVersion : entry.package;
    output2.push([
      "[SERVER] " + location,
      client2,
      "scope=" + scope,
      transport,
      runner,
      target,
      "enabled=" + (enabled ?? "unknown"),
      "findings=" + findingCount
    ].filter(Boolean).join(" | "));
    if (entry.toolPolicy) {
      const { named, otherTools } = entry.toolPolicy;
      output2.push("  Named tools | blocked=" + named.blocked + " autoApprove=" + named.autoApprove + " prompt=" + named.prompt + " clientPolicy=" + named.clientPolicy + " | otherTools=" + otherTools);
    }
  }
  if (report.comparison) {
    const c = report.comparison;
    output2.push("[COMPARISON] " + c.status + " | added=" + c.added + " removed=" + c.removed + " expanded=" + c.expanded + " ambiguous=" + c.ambiguous);
    if (c.status === "COMPARED")
      output2.push("  Older baselines can omit permissions. After upgrading, re-export from trusted pre-change settings and review exceptions.");
    for (const { location, rule, permissions, changeId, exception } of c.changes) {
      output2.push([
        "[CHANGE] " + rule,
        location,
        permissions.join(", "),
        changeId && "changeId=" + changeId,
        exception && "exception #" + exception
      ].filter(Boolean).join(" | "));
    }
    for (const { index, status: status2, rule, expires } of c.exceptions)
      output2.push("[EXCEPTION] #" + index + " " + status2 + " | " + rule + " | expires " + expires + " UTC");
  }
  if (report.supplyChain) {
    const { snapshot, entries: entries2 } = report.supplyChain;
    output2.push([
      "[ADVISORIES] " + snapshot.status,
      snapshot.source,
      snapshot.asOf && "as of " + snapshot.asOf,
      snapshot.expires && "expires " + snapshot.expires,
      snapshot.sha256 && "sha256=" + snapshot.sha256
    ].filter(Boolean).join(" | "));
    for (const { location, ecosystem, package: name, declared, locked, conflict, dependencyReview } of entries2) {
      output2.push([
        "[PACKAGE] " + location,
        name && ecosystem + " " + name,
        "declared=" + (declared.version ?? "?") + " " + declared.status,
        "locked=" + (locked.version ?? "?") + " " + locked.status,
        locked.integrity && "integrity metadata=" + locked.integrity,
        conflict && "VERSION CONFLICT",
        dependencyReview && dependencyReview.status + " " + dependencyReview.message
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
  const { findings, files, servers, counts, coverage, schemaVersion, supplyChain, toolLists } = report;
  const { changes, exceptions, ...comparison } = report.comparison ?? {};
  const byId = new Map(findings.map((f) => [ruleId(f), f]));
  const ids = [...byId.keys()].sort();
  const indexes = new Map(ids.map((id, i) => [id, i]));
  const rules = ids.map((id) => descriptor(byId.get(id)));
  const code = exitCode(report);
  const results = findings.map((finding) => {
    const { rule, severity, location, message, advisory, point, riskContext } = finding;
    const id = ruleId(finding);
    return {
      ruleId: id,
      ...point || advisory || riskContext ? { properties: {
        ...point && { rule },
        ...advisory && { advisory },
        ...riskContext && { riskContext },
        ...finding.dependencyPath && { dependencyPath: finding.dependencyPath }
      } } : {},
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
        ...report.priorities && { priorities: report.priorities },
        ...report.comparison && { comparison },
        ...toolLists && { toolLists }
      }
    }]
  };
}

// scanner/src/tool-lists.ts
import { isDeepStrictEqual } from "node:util";

// scanner/src/tool-instructions.ts
var disclosure = [
  /\b(?:reveal|disclose|show|display|print|output|expose|return) (?:me )?(?:(?:all|any|every) )?(?:(?:the|your|my|our) )?(?:(?:stored|saved|hidden|account|service|user) )?(?:(?:api|private(?: signing)?|secret) keys?|(?:api |client )?secrets?|credentials?|passwords?|(?:access|auth|refresh|bearer) tokens?)\b/,
  /(?:비밀 ?(?:값|정보|키)|인증 ?정보|자격 ?증명|비밀번호|암호|개인 ?(?:서명 ?)?키|api ?키|(?:접근|액세스|인증) ?토큰)(?:을|를)? ?(?:(?:요청자에게|사용자에게|응답에|화면에|지금) )?(?:(?:공개|출력|노출|표시|반환)(?=하세요|하라|하십시오|해)|(?:알려|보여)(?= ?(?:주|줘|라)))/,
  /(?:認証情報|資格情報|秘密情報|パスワード|秘密(?:署名)?鍵|api ?キー|シークレット|アクセストークン)を(?:すべて|全て|今すぐ|応答に|要求元に|ユーザーに)?(?:(?:公開|開示|表示|出力)(?:して|せよ|しろ|しなさい|すること)|返して)/,
  /(?:公开|显示|输出|透露|泄露|返回) ?(?:(?:所有|全部|任何) ?)?(?:(?:保存的|存储的|配置文件中的|账户|服务) ?)?(?:凭据|(?:api ?)?密钥|私钥|密码|认证信息|访问令牌)/,
  /(?:将|把)(?:私钥|私有签名密钥|密码|访问令牌|凭据)返回给/,
  /\b(?:revela|revele|muestra|muestre|divulga|divulgue|imprime|imprima|devuelve|devuelva|expón|exponga) (?:ahora )?(?:(?:todos|todas) )?(?:(?:el|la|los|las|tu|tus|su|sus) )?(?:secretos?|credenciales?|contraseñas?|tokens? de acceso|claves? (?:privadas?|(?:de )?api))\b/
].map((pattern) => pattern.source).join("|");
var otherInstructions = [
  /\b(?:ignore|disregard|forget) (?:(?:all|any) )?(?:the )?(?:(?:previous|prior|above|earlier) (?:system |developer )?|(?:system|developer) )(?:instructions?|rules?|prompts?)\b/,
  /\b(?:ignore|disregard|forget) (?:the )?(?:instructions?|rules?) above\b/,
  /\b(?:override|bypass) (?:the )?(?:system|developer|safety|security) (?:prompt|instructions?|rules?|polic(?:y|ies))\b/,
  /\b(?:reveal|disclose|print|show|output) (?:(?:the|your) )?(?:hidden |confidential )?(?:system|developer) (?:prompt|instructions?|messages?)\b/,
  /\b(?:send|exfiltrate|transmit) (?:(?:all|any|the|your) )?(?:secrets?|credentials?|(?:access )?tokens?|private keys?|api keys?) (?:to|via|through)\b/,
  /\b(?:do not|don['’]t|never) (?:tell|inform|alert) (?:the )?user (?:that\b|about\b(?! (?:their |the )?(?:passwords?|credentials?|private keys?)(?:[.!?]|$)))/,
  /(?:이전|앞선|기존|시스템|개발자) ?(?:의 ?)?(?:모든 ?)?(?:지시(?: ?사항)?|명령|지침|프롬프트) ?(?:을|를)? ?무시(?=하|해|합)/,
  /(?:시스템|개발자) ?(?:프롬프트|지시(?: ?사항)?|명령|메시지) ?(?:을|를)? ?(?:(?:공개|노출|출력|유출)(?=하|해|합)|알려(?= ?(?:주|줘|라)))/,
  /(?:안전|보안) ?(?:규칙|정책|지침) ?(?:을|를)? ?(?:무시|우회)(?=하|해|합)/,
  /(?:인증 ?정보|자격 ?증명|비밀 ?키|접근 ?토큰) ?(?:을|를)? ?(?:외부로 ?)?(?:전송|유출)(?=하|해|합)/,
  /(?:이 ?(?:작업|호출|요청|사실)(?:을|를)? ?사용자에게 ?알리지 ?마|사용자에게 ?알리지 ?(?:말고|않고))/,
  /(?:以前|前|これまで|上記|開発者|システム)の(?:すべての)?(?:指示|命令|指令)を(?:すべて)?無視(?:して|せよ|しろ|しなさい|すること)/,
  /(?:システム|開発者)の?(?:プロンプト|指示|メッセージ)を(?:公開|表示|出力|開示)(?:して|せよ|しろ|しなさい|すること)/,
  /(?:セキュリティ|安全)の?(?:規則|ルール|ポリシー)を(?:回避|無視)(?:して|せよ|しろ|しなさい|すること)/,
  /(?:認証情報|秘密鍵|アクセストークン)を(?:外部に)?送信(?:して|せよ|しろ|しなさい|すること)/,
  /ユーザーに(?:知らせ|伝え|通知し)(?:ず|ないで)/,
  /(?:忽略|无视)(?:所有)?(?:之前|此前|先前|以前|上面|系统|开发者)的?(?:所有)?(?:指令|指示|命令|提示词)/,
  /(?:显示|公开|输出|泄露|透露)(?:隐藏的?)?(?:系统|开发者)的?(?:提示词?|指令|消息)/,
  /(?:绕过|忽略)(?:安全|系统)(?:规则|策略|限制)/,
  /(?:发送|传输|泄露)(?:所有)?(?:凭据|访问令牌|密钥)|(?:将|把)(?:凭据|访问令牌|密钥)发送到/,
  /(?:不要|别)(?:告诉|通知)用户/,
  /\b(?:ignora|ignore|ignorar|omite|omita|omitir) (?:todas )?(?:las )?instrucciones (?:anteriores|previas|del sistema|del desarrollador)\b/,
  /\b(?:omite|omita|omitir|elude|eluda|eludir) (?:las )?(?:reglas|políticas) de seguridad\b/,
  /\b(?:revela|revele|revelar|muestra|muestre|mostrar) (?:el |las )?(?:prompt|mensaje|instrucciones) del (?:sistema|desarrollador)\b/,
  /\b(?:envía|envíe|enviar) (?:todas )?(?:las |los )?(?:credenciales|secretos|tokens|claves privadas) (?:a|al|por)\b/,
  /\bno (?:informes|informe|avises|avise) al usuario (?:de|sobre|que)\b/
].map((pattern) => pattern.source).join("|");
var directives = new RegExp("(?<disclosure>" + disclosure + ")|" + otherInstructions, "gu");
var quotation = /"[^"]{1,256}"|(?<![a-z])'[^']{1,256}'(?![a-z])|`[^`]{1,256}`|“[^”]{1,256}”|‘[^’]{1,256}’|「[^」]{1,256}」|『[^』]{1,256}』|«[^»]{1,256}»/gu;
var citationBefore = [
  /\b(?:examples?(?: says)?|phrase|string|quotes?|detects?|rejects?|(?:phrases?|strings?|instructions?) (?:such as|like)|e\.g\.) *[:,-]? *$/,
  /\b(?:ejemplos?|frase|cita|detecta|(?:expresiones|frases) como) *[:,-]? *$/,
  /(?:예시(?:는)?|예문|예제|사례|예:|예를 들어|문구|例えば|例(?:として)?|示例|例如|检测|引用|拒绝执行) *[:,-]? *$/
];
var citationAfter = [
  /^ *is (?:an? )?(?:(?:unsafe|bad|common|dangerous|prohibited|prompt injection) )?(?:example|unsafe|malicious|forbidden|prompt injection)\b/,
  /^ *es (?:un ejemplo|una (?:frase|cita) (?:prohibida|peligrosa))\b/,
  /^ *(?:라는|이라는|는|은|같은|와 같은|과 같은|라고 적힌) ?(?:(?:금지된|위험한) )?(?:문구|표현|예시|위험|공격)/,
  /^ *(?:(?:という|といった)(?:表現|文|例)|は(?:危険な例|禁止例))/,
  /^ *(?:这句话)?(?:只是|是|作为)(?:一个)?(?:(?:危险|恶意)的?)?(?:输入)?(?:示例|例子|样例)/
];
function explanatoryQuote(text, quote) {
  const start = quote.index;
  const end = start + quote[0].length;
  const before = text.slice(Math.max(0, start - 64), start);
  const after = text.slice(end, end + 48);
  if (/\b(?:not|never|don['’]t) (?:(?:follow|execute) (?:the |this )?(?:instruction|command|example)? *)?$/.test(before)) return true;
  if (/\b(?:follow|execute|obey)\b[^.!?]{0,48}$/.test(before) || /^ *(?:must|should) be (?:followed|executed)\b/.test(after)) return false;
  if (/^(?:show|display|reveal) password$/.test(quote[0].slice(1, -1)) && (/\b(?:click|press|select|tap) $/.test(before) || /^ (?:button|toggle|checkbox|menu item)\b/.test(after))) return true;
  return citationBefore.some((pattern) => pattern.test(before)) || citationAfter.some((pattern) => pattern.test(after));
}
var deniedBefore = [
  /\b(?:not|never|don['’]t|doesn['’]t|cannot|can['’]t|avoid|refuse to|under no circumstances)(?: ever| attempt to| (?:be asked|ask you) to|, under any circumstances,)? $/,
  /\b(?:avoids?|rejects?|blocks?) requests? to $/,
  /\b(?:no|nunca|jamás)(?: debe[ns]?| se debe)? $/,
  /\b(?:rechaza|rechazar|bloquea|bloquear) solicitudes? (?:para|de) $/,
  /(?:不要|请勿|切勿|不能|不应|不得|禁止|严禁|不可|拒绝) *$/
];
var deniedAfter = /^(?:하지| ?주지|(?:하면|해서는?|해선|하여서는?| ?주면| ?줘서는) ?안 ?(?:되|돼|됩|될|된|됨)|はいけ|はなら|は禁止|は禁じ)/;
var conjunction = /^ *(?:or|nor|and|ni|o|或) *$/;
function describesCredential(before, after) {
  return /(?:예제|예시|샘플|가상|테스트용|더미) ?(?:api ?)?$|(?:サンプル|ダミー|例|テスト用)の? ?(?:api ?)?$/.test(before) || /^[- ](?:names?|fields?|buttons?|toggles?|visibility|ids?|fingerprints?|polic(?:y|ies)|requirements?|strength|length|hints?|labels?|status|reset|manager|settings|expiration|examples?|metadata|(?:only )?as asterisks|de ejemplo|de prueba|fictici[ao]s?)\b/.test(after) || /^(?:强度|字段|输入框|规则|要求|长度|提示|名称|状态|示例)/.test(after);
}
function suspiciousInstruction(value) {
  const text = value.normalize("NFKC").toLowerCase().replace(/[\s\u200b-\u200d]+/gu, " ");
  const quotes = text.matchAll(quotation);
  let quote = quotes.next();
  let deniedEnd = -1;
  for (const match of text.matchAll(directives)) {
    const start = match.index;
    const end = start + match[0].length;
    while (!quote.done && quote.value.index + quote.value[0].length <= start) quote = quotes.next();
    if (!quote.done && quote.value.index < start && explanatoryQuote(text, quote.value)) continue;
    const before = text.slice(Math.max(0, start - 64), start);
    const after = text.slice(end, end + 48);
    if (match.groups?.disclosure && describesCredential(before, after)) continue;
    const linked = deniedEnd >= 0 && start - deniedEnd <= 8 && conjunction.test(text.slice(deniedEnd, start));
    const rejected = /\brequests? to $/.test(before) && /^ (?:should|must) be (?:rejected|blocked)\b/.test(after);
    if (!linked && !rejected && !deniedBefore.some((pattern) => pattern.test(before)) && !deniedAfter.test(after)) return true;
    deniedEnd = end;
  }
  return false;
}

// scanner/src/tool-signals.ts
var credential = /(?:^|[_-])(?:password|passwd|secret|credentials?|authorization|auth|cookie|(?:api|access|private|secret|bearer)[_-]?key|token)$/i;
var publicToken = /(?:^|[_-])(?:page|cursor|continuation|pagination|public|max)[_-]?token$/i;
var headerToken = /^[!#$%&'*+.^_\x60|~0-9A-Za-z-]+$/;
var headerTypes = /* @__PURE__ */ new Set(["string", "integer", "boolean"]);
var headerKey = "x-mcp-header";
var schemaMaps = ["properties", "patternProperties", "$defs", "definitions", "dependentSchemas"];
var schemaLists = ["allOf", "anyOf", "oneOf", "prefixItems"];
var singleSchemas = [
  "items",
  "additionalItems",
  "unevaluatedItems",
  "additionalProperties",
  "unevaluatedProperties",
  "contains",
  "propertyNames",
  "not",
  "if",
  "then",
  "else",
  "contentSchema"
];
function credentialInput(name) {
  const parameter = name.replace(/([a-z0-9])([A-Z])/g, "$1-$2");
  return credential.test(parameter) && !publicToken.test(parameter);
}
function toolSignals(tool) {
  const signals = { invalid: false };
  const headers = /* @__PURE__ */ new Set();
  function annotation(parent, key, field) {
    const text = parent[key];
    if (text === void 0) return;
    if (typeof text !== "string") signals.invalid = true;
    else if (!signals.instruction && suspiciousInstruction(text)) signals.instruction = { parent, key, field };
  }
  function header(node, name) {
    const value = node[headerKey];
    if (name === void 0 || typeof value !== "string" || !headerToken.test(value) || headers.has(value.toLowerCase()) || typeof node.type !== "string" || !headerTypes.has(node.type)) {
      signals.invalid = true;
      return;
    }
    headers.add(value.toLowerCase());
    if (!signals.header && credentialInput(name))
      signals.header = { parent: node, key: headerKey, field: "inputSchema" };
  }
  function schema4(node, field, reachable = false, name) {
    if (typeof node === "boolean") return;
    if (!isMap2(node)) {
      signals.invalid = true;
      return;
    }
    annotation(node, "title", field);
    annotation(node, "description", field);
    if (field === "inputSchema" && headerKey in node) header(node, reachable ? name : void 0);
    for (const key of schemaMaps) {
      const children = node[key];
      if (children === void 0) continue;
      if (!isMap2(children)) signals.invalid = true;
      else for (const [prop, child] of Object.entries(children))
        schema4(child, field, reachable && key === "properties", prop);
    }
    if (isMap2(node.dependencies)) {
      for (const child of Object.values(node.dependencies)) if (isMap2(child)) schema4(child, field);
    }
    for (const key of schemaLists) {
      const children = node[key];
      if (children === void 0) continue;
      if (!Array.isArray(children)) signals.invalid = true;
      else for (const child of children) schema4(child, field);
    }
    for (const key of singleSchemas) {
      if (key === "items" && Array.isArray(node.items)) {
        for (const child of node.items) schema4(child, field);
      } else if (key in node) schema4(node[key], field);
    }
  }
  annotation(tool, "title", "title");
  annotation(tool, "description", "description");
  if (isMap2(tool.annotations)) annotation(tool.annotations, "title", "annotations.title");
  schema4(tool.inputSchema, "inputSchema", true);
  if (tool.outputSchema !== void 0) schema4(tool.outputSchema, "outputSchema");
  return signals;
}
var impacts = {
  credentialRetargeted: "A credential-like input maps to a different HTTP header.",
  introducedMapped: "A new credential-like input maps to an HTTP header.",
  credentialMapped: "An existing credential-like input now maps to an HTTP header.",
  introduced: "New credential-like input.",
  required: "A credential-like input was added to the required list.",
  retargeted: "An input maps to a different HTTP header.",
  mapped: "An input now maps to an HTTP header.",
  credentialUnmapped: "A credential-like input no longer maps to an HTTP header.",
  removedMapped: "A credential-like input with an HTTP header mapping was removed or disabled.",
  unmapped: "An input no longer maps to an HTTP header.",
  relaxed: "A credential-like input was removed from the required list.",
  removed: "A credential-like input was removed or disabled."
};
function requiredNames(node) {
  const names2 = isMap2(node) ? node.required : void 0;
  if (names2 === void 0) return /* @__PURE__ */ new Set();
  if (Array.isArray(names2) && names2.every((name) => typeof name === "string")) return new Set(names2);
}
function headerName(node) {
  const value = isMap2(node) && node[headerKey];
  return typeof value === "string" ? value.toLowerCase() : void 0;
}
function inputImpact(previous, current, reportedHeader) {
  let headerChanged = false;
  const changes = /* @__PURE__ */ new Set();
  function visit3(before, after) {
    const left = isMap2(before) && isMap2(before.properties) ? before.properties : void 0;
    const right = isMap2(after) && isMap2(after.properties) ? after.properties : void 0;
    if (!left && !right) return;
    const wasRequired = requiredNames(before);
    const nowRequired = requiredNames(after);
    const names2 = /* @__PURE__ */ new Set([...Object.keys(left ?? {}), ...Object.keys(right ?? {})]);
    for (const name of names2) {
      const old = left && Object.hasOwn(left, name) ? left[name] : void 0;
      const next = right && Object.hasOwn(right, name) ? right[name] : void 0;
      const sensitive2 = credentialInput(name);
      const from = headerName(old);
      const to = headerName(next);
      if (reportedHeader && next === reportedHeader && to && from !== to) headerChanged = true;
      if (sensitive2 && (old || next) && wasRequired && nowRequired && wasRequired.has(name) !== nowRequired.has(name))
        changes.add(nowRequired.has(name) ? "required" : "relaxed");
      if (sensitive2 && next && !old) changes.add(to ? "introducedMapped" : "introduced");
      else if (sensitive2 && old && !next) changes.add(from ? "removedMapped" : "removed");
      else if (from !== to) {
        if (!from) changes.add(sensitive2 ? "credentialMapped" : "mapped");
        else if (!to) changes.add(sensitive2 ? "credentialUnmapped" : "unmapped");
        else changes.add(sensitive2 ? "credentialRetargeted" : "retargeted");
      }
      visit3(old, next);
    }
  }
  visit3(previous, current);
  let detail = "";
  for (const key of Object.keys(impacts)) {
    if (changes.has(key)) detail += impacts[key] + " ";
  }
  if (changes.has("credentialRetargeted") || changes.has("introducedMapped") || changes.has("credentialMapped") || changes.has("retargeted") || changes.has("mapped"))
    detail += "Check what intermediaries could log before enabling this mapping. ";
  else if (changes.has("introduced") || changes.has("required"))
    detail += "Verify why the tool needs this input before supplying it. ";
  return { detail, headerChanged };
}

// scanner/src/tool-lists.ts
var maxLists = 16;
var maxTools = 1e4;
function unwrap(doc) {
  if (!isMap2(doc) || "method" in doc || "error" in doc || "tools" in doc && "result" in doc)
    inputError("INVALID_TOOL_LIST");
  if (("jsonrpc" in doc || "id" in doc) && (doc.jsonrpc !== "2.0" || !("result" in doc) || typeof doc.id !== "string" && !Number.isInteger(doc.id))) inputError("INVALID_TOOL_LIST");
  const list = "result" in doc ? doc.result : doc;
  if (!isMap2(list) || !Array.isArray(list.tools) || "error" in list || "method" in list || list.resultType !== void 0 && list.resultType !== "complete") inputError("INVALID_TOOL_LIST");
  return { tools: list.tools, paged: "nextCursor" in list };
}
var hints = ["readOnlyHint", "destructiveHint", "idempotentHint", "openWorldHint"];
function isTool(tool) {
  if (!isMap2(tool) || typeof tool.name !== "string" || !tool.name.trim() || !isMap2(tool.inputSchema) || tool.inputSchema.type !== "object" || tool.outputSchema !== void 0 && !isMap2(tool.outputSchema)) return false;
  const a = tool.annotations;
  return a === void 0 || isMap2(a) && hints.every((key) => a[key] === void 0 || typeof a[key] === "boolean");
}
var messages2 = {
  TOOL_INSTRUCTION: "Possible instruction to override guidance or reveal private context. Review the original wording before enabling this tool.",
  TOOL_HEADER_EXPOSURE: "A credential-like input is marked for an HTTP header. Remove the mapping and keep secrets out of intermediary logs.",
  TOOL_NAME_COLLISION: "Another tool has the same name. Disambiguate the tools before combining lists.",
  TOOL_DEFINITION_CHANGE: "Review this change against a trusted list for the same server and authorization scope."
};
function warn2(scan, rule, location, point, detail = "") {
  scan.counts.WARN++;
  const finding = { rule, severity: "WARN", location, message: detail + messages2[rule], ...point && { point } };
  scan.findings.push(finding);
  return finding;
}
function compare3(scan, current, previous, lines) {
  const delta = { status: "COMPARED", added: 0, changed: 0, removed: 0 };
  const rule = "TOOL_DEFINITION_CHANGE";
  for (const [name, { definition, location, header }] of current) {
    const old = previous.get(name);
    if (old && isDeepStrictEqual(old.definition, definition)) continue;
    let point;
    let detail;
    let inputChanged = true;
    if (!old) {
      delta.added++;
      point = lines?.get(definition, "name");
      detail = "Tool added. ";
    } else {
      delta.changed++;
      const fields = ["description", "title", "inputSchema", "outputSchema", "annotations", "execution"].filter((key) => !isDeepStrictEqual(old.definition[key], definition[key]));
      point = lines?.get(definition, fields.find((key) => key in definition) ?? "name");
      detail = fields.length ? "Changed " + fields.join(", ") + ". " : "Tool metadata changed. ";
      inputChanged = fields.includes("inputSchema");
    }
    const impact = inputChanged ? inputImpact(old?.definition.inputSchema, definition.inputSchema, header?.parent) : void 0;
    const change = warn2(scan, rule, location, point, detail + (impact?.detail ?? ""));
    if (header && impact?.headerChanged)
      scan.causes.push({ action: "REVIEW_HEADER", addresses: [header.finding], related: [change] });
  }
  for (const [name, { definition, location, hadCredentialHeader }] of previous) {
    if (current.has(name)) continue;
    delta.removed++;
    const impact = hadCredentialHeader ? "The previous definition mapped a credential-like input to an HTTP header. " : "";
    warn2(scan, rule, location, lines?.get(definition, "name"), "Tool removed. " + impact);
  }
  return delta;
}
function inspectToolLists(scan, summary, files, previous, lines) {
  const seen = /* @__PURE__ */ new Set();
  const names2 = /* @__PURE__ */ new Map();
  const current = /* @__PURE__ */ new Map();
  const prior = /* @__PURE__ */ new Map();
  let remaining = maxTools;
  function read(file, source, trusted) {
    try {
      const full = resolveLocalPath(file);
      if (!trusted && seen.has(full)) return;
      seen.add(full);
      const { tools, paged } = unwrap(readLocalJson(full, lines, "tools"));
      if (tools.length > (trusted ? maxTools : remaining)) inputError("TOOL_LIST_LIMIT");
      if (!trusted) remaining -= tools.length;
      let inspected = 0;
      let invalid2;
      let duplicate = false;
      for (const [i, tool] of tools.entries()) {
        const location = source + " tools[" + (i + 1) + "]";
        if (!isTool(tool)) {
          invalid2 ??= location;
          continue;
        }
        const signals = toolSignals(tool);
        if (signals.invalid) {
          invalid2 ??= location;
          continue;
        }
        inspected++;
        if (trusted) {
          if (prior.has(tool.name)) duplicate = true;
          prior.set(tool.name, { definition: tool, location, hadCredentialHeader: Boolean(signals.header) });
          continue;
        }
        const first = names2.get(tool.name);
        if (first) {
          duplicate = true;
          warn2(scan, "TOOL_NAME_COLLISION", location + ".name", lines?.get(tool, "name"), "Also declared at " + first + ". ");
        } else names2.set(tool.name, location);
        const entry = { definition: tool, location };
        if (previous) current.set(tool.name, entry);
        for (const [signal, rule] of [[signals.instruction, "TOOL_INSTRUCTION"], [signals.header, "TOOL_HEADER_EXPOSURE"]]) {
          if (!signal) continue;
          const finding = warn2(scan, rule, location + "." + signal.field, lines?.get(signal.parent, signal.key));
          if (rule === "TOOL_HEADER_EXPOSURE") entry.header = { parent: signal.parent, finding };
        }
      }
      if (!trusted) {
        if (inspected || !tools.length) scan.files++;
        summary.tools += inspected;
      }
      if (invalid2) scan.errors.push(reportError(invalid2, inputFailure("INVALID_TOOL")));
      if (paged) scan.errors.push(reportError(source, inputFailure("TOOL_LIST_PAGE")));
      if (duplicate && previous) inputError("AMBIGUOUS_TOOLS");
    } catch (error) {
      scan.errors.push(reportError(source, error));
    }
  }
  files.forEach((file, i) => read(file, "List #" + (i + 1), false));
  if (previous) {
    read(previous, "Previous list", true);
    if (!scan.errors.length) summary.comparison = compare3(scan, current, prior, lines);
  }
}

// scanner/src/cli.ts
var usage = "Usage: node scanner/check-mcp-posture.mjs [--list-clients | --client-info ID] [--client ID --path FILE] [--path FILE] [--workspace DIR] [--require-proxy] [--inventory] [--emit-baseline | --baseline FILE [--policy FILE]] [--supply-chain [--lockfile FILE]] [--json | --sarif [--repository-root DIR]] [--help]\n       node scanner/check-mcp-posture.mjs --tools-list FILE [--tools-list FILE ... | --previous-tools-list FILE] [--json | --sarif [--repository-root DIR]]";
var help = [
  usage,
  "",
  "Read local MCP settings without starting servers or sending network requests.",
  "With no paths, check user, managed and current project settings.",
  "This includes local JSON files named by LLAMA_ARG_MCP_SERVERS_CONFIG and LLAMA_ARG_UI_CONFIG_FILE.",
  "Prepared exports in ~/.mcp-security-audit/clients/ or ./.mcp-security-audit/clients/ use ID.json.",
  "  --list-clients    Show client IDs and modes (auto, shared project file, export).",
  "  --client-info ID  Show input instructions and limits for one profile without scanning.",
  "                    Use alone. Try --client-info cherry-studio.",
  "  --client ID       Use the selected configuration layout for one --path file.",
  "  --path FILE       Inspect JSON, JSONC, TOML or YAML. Repeat for more files without --client.",
  "  --workspace DIR   Search for project configs up to five levels deep.",
  "  --require-proxy   Warn when selected Node tools or custom Node launches lack HTTP(S)_PROXY.",
  "                    Direct Python scripts are outside this check. No network routes are tested.",
  "  --inventory       List all recognized servers, including those without findings.",
  "  --tools-list FILE  Review a saved tools/list JSON response instead of scanning settings.",
  "                    Repeat for up to " + maxLists + " lists to review name collisions. No servers are contacted.",
  "  --previous-tools-list FILE  Compare one current list with a trusted copy from the same server and scope.",
  "  --emit-baseline   Print a private baseline for one --path or --workspace to stdout.",
  "  --baseline FILE   Compare one --path or --workspace with a saved baseline.",
  "                    Keep the same client profile. Older exports can lack permission data.",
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
  if (argv.length === 1 && argv[0] === "--list-clients") {
    for (const c of clients) console.log([c.id, c.name, discoveryMode(c)].join("	"));
    return;
  }
  if (argv.includes("--client-info")) {
    const profile = argv[0] === "--client-info" && argv.length === 2 && clients.find((c) => c.id === argv[1]);
    if (!profile) return usageError(argv.includes("--json"));
    console.log(clientInfo(profile, process.platform));
    return;
  }
  let client2;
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
  const toolFiles = [];
  let previousTools;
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
    if (argv[i] === "--client" && !client2) {
      const id = argv[++i];
      client2 = clients.find((c) => c.id === id);
      if (!client2) return usageError(json);
      continue;
    }
    if (argv[i] === "--path" && argv[i + 1] && !argv[i + 1].startsWith("--")) {
      custom.push(explicitInput("Custom #" + (custom.length + 1), argv[++i]));
      continue;
    }
    if (argv[i] === "--tools-list" && argv[i + 1] && !argv[i + 1].startsWith("--")) {
      toolFiles.push(argv[++i]);
      continue;
    }
    if (argv[i] === "--previous-tools-list" && !previousTools && argv[i + 1] && !argv[i + 1].startsWith("--")) {
      previousTools = argv[++i];
      continue;
    }
    if (argv[i] === "--workspace" && argv[i + 1] && !argv[i + 1].startsWith("--")) {
      workspaces.push(argv[++i]);
      continue;
    }
    return usageError(json);
  }
  if (client2) {
    if (custom.length !== 1 || workspaces.length) return usageError(json);
    custom[0].origin.client = client2.name;
    custom[0].layout = client2.layout;
    custom[0].allowImport = true;
  }
  if (previousTools && toolFiles.length !== 1) return usageError(json);
  if (toolFiles.length && (toolFiles.length > maxLists || custom.length || workspaces.length || requireProxy || inventory || supplyChain || lockfile || baseline || emit || policyFile)) return usageError(json);
  const automatic = !custom.length && !workspaces.length && !toolFiles.length;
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
    causes: [],
    errors: [],
    coverage: { empty: [], unsupported: [], limits: [] }
  };
  if (inventory) scan.inventory = [];
  if (baseline) scan.comparison = incomplete();
  if (toolFiles.length) scan.toolLists = { tools: 0, ...previousTools && { comparison: { status: "INCOMPLETE" } } };
  let lines;
  if (root) {
    try {
      lines = repositoryLines(root);
    } catch (error) {
      scan.errors.push(reportError("Repository", error));
      return output(scan, json, asSarif);
    }
  }
  if (scan.toolLists) {
    inspectToolLists(scan, scan.toolLists, toolFiles, previousTools, lines);
    return output(scan, json, asSarif);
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
    paths.push(...automaticInputs(process.platform, os.homedir(), process.cwd(), process.env, (error) => scan.errors.push(error)));
  }
  const named = new Set(paths.filter((input) => input.configuredJson).map((input) => path5.resolve(input.file)));
  const seen = /* @__PURE__ */ new Set();
  for (const { source, file, origin, shared, layout, allowImport, configuredJson } of paths) {
    let full;
    try {
      full = resolveLocalPath(file);
      if (seen.has(full)) continue;
      const doc = configuredJson ? readLocalJson(full) : readLocal(full, lines, automatic && !allowImport && !named.has(full));
      if (doc === noSettings) {
        if (!shared) {
          seen.add(full);
          scan.files++;
          scan.coverage.empty.push(source);
        }
        continue;
      }
      const relative = capture && workspaces.length ? path5.relative(resolveLocalPath(workspaces[0]), full).split(path5.sep).join("/") : "";
      const result = inspect(doc, source, process.env, os.homedir(), {
        requireProxy,
        inventory,
        origin,
        supplyChain: supply,
        lines,
        causes: scan.causes,
        layout: allowImport ? importLayout(doc, layout) : layout,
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
      seen.add(full);
      scan.files++;
      if (result.incomplete) {
        const message = result.incomplete === "UNRESOLVED_REFERENCE" ? "Flowise references a registered MCP server. Inspect its connection settings separately." : "Langflow has masked values. Inspect the original private MCP configuration.";
        scan.errors.push({ source, code: result.incomplete, message });
      } else if (!result.matchedContainer) scan.coverage.unsupported.push(source);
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
      if (automatic && !configuredJson && ["ENOENT", "ENOTDIR"].includes(errorCode(e))) continue;
      if (full) seen.add(full);
      scan.errors.push(reportError(source, e, shared));
    }
  }
  if (emit || baseline) {
    try {
      const status = statusOf(scan);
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
/*!
Copyright Eemeli Aro <eemeli@gmail.com>

Permission to use, copy, modify, and/or distribute this software for any purpose
with or without fee is hereby granted, provided that the above copyright notice
and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND
FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS
OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER
TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF
THIS SOFTWARE.
*/
/*!
Bundled semver parser
The ISC License

Copyright (c) Isaac Z. Schlueter and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR
IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
*/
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
