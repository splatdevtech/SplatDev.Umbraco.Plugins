import { f as M, u as R, E as b, A as P, j as U } from "./chunks/lit-element-D6O-zI68.js";
import { n as it, a as at, y as lt, b as ut, S as ct, i as dt, c as ht, d as ft, T as pt, D as $t, e as yt, w as mt, r as gt } from "./chunks/lit-element-D6O-zI68.js";
/**
 * @license
 * Copyright 2022 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const F = !1;
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const Q = (t) => (s, e) => {
  e !== void 0 ? e.addInitializer(() => {
    customElements.define(t, s);
  }) : customElements.define(t, s);
};
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const x = { attribute: !0, type: String, converter: R, reflect: !1, hasChanged: M }, O = (t = x, s, e) => {
  const { kind: n, metadata: r } = e;
  let o = globalThis.litPropertyMetadata.get(r);
  if (o === void 0 && globalThis.litPropertyMetadata.set(r, o = /* @__PURE__ */ new Map()), n === "setter" && ((t = Object.create(t)).wrapped = !0), o.set(e.name, t), n === "accessor") {
    const { name: i } = e;
    return { set(a) {
      const l = s.get.call(this);
      s.set.call(this, a), this.requestUpdate(i, l, t, !0, a);
    }, init(a) {
      return a !== void 0 && this.C(i, void 0, t, a), a;
    } };
  }
  if (n === "setter") {
    const { name: i } = e;
    return function(a) {
      const l = this[i];
      s.call(this, a), this.requestUpdate(i, l, t, !0, a);
    };
  }
  throw Error("Unsupported decorator location: " + n);
};
function k(t) {
  return (s, e) => typeof e == "object" ? O(t, s, e) : ((n, r, o) => {
    const i = r.hasOwnProperty(o);
    return r.constructor.createProperty(o, n), i ? Object.getOwnPropertyDescriptor(r, o) : void 0;
  })(t, s, e);
}
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
function W(t) {
  return k({ ...t, state: !0, attribute: !1 });
}
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
function Z(t) {
  return (s, e) => {
    const n = typeof s == "function" ? s : s[e];
    Object.assign(n, t);
  };
}
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const y = (t, s, e) => (e.configurable = !0, e.enumerable = !0, Reflect.decorate && typeof s != "object" && Object.defineProperty(t, s, e), e);
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
function G(t, s) {
  return (e, n, r) => {
    const o = (i) => {
      var a;
      return ((a = i.renderRoot) == null ? void 0 : a.querySelector(t)) ?? null;
    };
    if (s) {
      const { get: i, set: a } = typeof n == "object" ? e : r ?? (() => {
        const l = Symbol();
        return { get() {
          return this[l];
        }, set(d) {
          this[l] = d;
        } };
      })();
      return y(e, n, { get() {
        let l = i.call(this);
        return l === void 0 && (l = o(this), (l !== null || this.hasUpdated) && a.call(this, l)), l;
      } });
    }
    return y(e, n, { get() {
      return o(this);
    } });
  };
}
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
let B;
function J(t) {
  return (s, e) => y(s, e, { get() {
    return (this.renderRoot ?? B ?? (B = document.createDocumentFragment())).querySelectorAll(t);
  } });
}
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
function K(t) {
  return (s, e) => y(s, e, { async get() {
    var n;
    return await this.updateComplete, ((n = this.renderRoot) == null ? void 0 : n.querySelector(t)) ?? null;
  } });
}
/**
 * @license
 * Copyright 2021 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
function V(t) {
  return (s, e) => {
    const { slot: n, selector: r } = t ?? {}, o = "slot" + (n ? `[name=${n}]` : ":not([name])");
    return y(s, e, { get() {
      var l;
      const i = (l = this.renderRoot) == null ? void 0 : l.querySelector(o), a = (i == null ? void 0 : i.assignedElements(t)) ?? [];
      return r === void 0 ? a : a.filter((d) => d.matches(r));
    } });
  };
}
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
function X(t) {
  return (s, e) => {
    const { slot: n } = t ?? {}, r = "slot" + (n ? `[name=${n}]` : ":not([name])");
    return y(s, e, { get() {
      var i;
      const o = (i = this.renderRoot) == null ? void 0 : i.querySelector(r);
      return (o == null ? void 0 : o.assignedNodes(t)) ?? [];
    } });
  };
}
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const _ = { ATTRIBUTE: 1, CHILD: 2 }, S = (t) => (...s) => ({ _$litDirective$: t, values: s });
let w = class {
  constructor(s) {
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  _$AT(s, e, n) {
    this._$Ct = s, this._$AM = e, this._$Ci = n;
  }
  _$AS(s, e) {
    return this.update(s, e);
  }
  update(s, e) {
    return this.render(...e);
  }
};
/**
 * @license
 * Copyright 2018 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const tt = S(class extends w {
  constructor(t) {
    var s;
    if (super(t), t.type !== _.ATTRIBUTE || t.name !== "class" || ((s = t.strings) == null ? void 0 : s.length) > 2) throw Error("`classMap()` can only be used in the `class` attribute and must be the only part in the attribute.");
  }
  render(t) {
    return " " + Object.keys(t).filter((s) => t[s]).join(" ") + " ";
  }
  update(t, [s]) {
    var n, r;
    if (this.st === void 0) {
      this.st = /* @__PURE__ */ new Set(), t.strings !== void 0 && (this.nt = new Set(t.strings.join(" ").split(/\s/).filter((o) => o !== "")));
      for (const o in s) s[o] && !((n = this.nt) != null && n.has(o)) && this.st.add(o);
      return this.render(s);
    }
    const e = t.element.classList;
    for (const o of this.st) o in s || (e.remove(o), this.st.delete(o));
    for (const o in s) {
      const i = !!s[o];
      i === this.st.has(o) || (r = this.nt) != null && r.has(o) || (i ? (e.add(o), this.st.add(o)) : (e.remove(o), this.st.delete(o)));
    }
    return b;
  }
});
/**
 * @license
 * Copyright 2018 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const q = "important", I = " !" + q, et = S(class extends w {
  constructor(t) {
    var s;
    if (super(t), t.type !== _.ATTRIBUTE || t.name !== "style" || ((s = t.strings) == null ? void 0 : s.length) > 2) throw Error("The `styleMap` directive must be used in the `style` attribute and must be the only part in the attribute.");
  }
  render(t) {
    return Object.keys(t).reduce((s, e) => {
      const n = t[e];
      return n == null ? s : s + `${e = e.includes("-") ? e : e.replace(/(?:^(webkit|moz|ms|o)|)(?=[A-Z])/g, "-$&").toLowerCase()}:${n};`;
    }, "");
  }
  update(t, [s]) {
    const { style: e } = t.element;
    if (this.ft === void 0) return this.ft = new Set(Object.keys(s)), this.render(s);
    for (const n of this.ft) s[n] == null && (this.ft.delete(n), n.includes("-") ? e.removeProperty(n) : e[n] = null);
    for (const n in s) {
      const r = s[n];
      if (r != null) {
        this.ft.add(n);
        const o = typeof r == "string" && r.endsWith(I);
        n.includes("-") || o ? e.setProperty(n, o ? r.slice(0, -11) : r, o ? q : "") : e[n] = r;
      }
    }
    return b;
  }
});
/**
 * @license
 * Copyright 2018 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const st = (t) => t ?? P;
/**
 * @license
 * Copyright 2020 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const { I: D } = U, j = (t) => t, C = () => document.createComment(""), m = (t, s, e) => {
  var o;
  const n = t._$AA.parentNode, r = s === void 0 ? t._$AB : s._$AA;
  if (e === void 0) {
    const i = n.insertBefore(C(), r), a = n.insertBefore(C(), r);
    e = new D(i, a, t, t.options);
  } else {
    const i = e._$AB.nextSibling, a = e._$AM, l = a !== t;
    if (l) {
      let d;
      (o = e._$AQ) == null || o.call(e, t), e._$AM = t, e._$AP !== void 0 && (d = t._$AU) !== a._$AU && e._$AP(d);
    }
    if (i !== r || l) {
      let d = e._$AA;
      for (; d !== i; ) {
        const g = j(d).nextSibling;
        j(n).insertBefore(d, r), d = g;
      }
    }
  }
  return e;
}, $ = (t, s, e = t) => (t._$AI(s, e), t), L = {}, H = (t, s = L) => t._$AH = s, N = (t) => t._$AH, v = (t) => {
  t._$AR(), t._$AA.remove();
};
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const T = (t, s, e) => {
  const n = /* @__PURE__ */ new Map();
  for (let r = s; r <= e; r++) n.set(t[r], r);
  return n;
}, rt = S(class extends w {
  constructor(t) {
    if (super(t), t.type !== _.CHILD) throw Error("repeat() can only be used in text expressions");
  }
  dt(t, s, e) {
    let n;
    e === void 0 ? e = s : s !== void 0 && (n = s);
    const r = [], o = [];
    let i = 0;
    for (const a of t) r[i] = n ? n(a, i) : i, o[i] = e(a, i), i++;
    return { values: o, keys: r };
  }
  render(t, s, e) {
    return this.dt(t, s, e).values;
  }
  update(t, [s, e, n]) {
    const r = N(t), { values: o, keys: i } = this.dt(s, e, n);
    if (!Array.isArray(r)) return this.ut = i, o;
    const a = this.ut ?? (this.ut = []), l = [];
    let d, g, u = 0, h = r.length - 1, c = 0, f = o.length - 1;
    for (; u <= h && c <= f; ) if (r[u] === null) u++;
    else if (r[h] === null) h--;
    else if (a[u] === i[c]) l[c] = $(r[u], o[c]), u++, c++;
    else if (a[h] === i[f]) l[f] = $(r[h], o[f]), h--, f--;
    else if (a[u] === i[f]) l[f] = $(r[u], o[f]), m(t, l[f + 1], r[u]), u++, f--;
    else if (a[h] === i[c]) l[c] = $(r[h], o[c]), m(t, r[u], r[h]), h--, c++;
    else if (d === void 0 && (d = T(i, c, f), g = T(a, u, h)), d.has(a[u])) if (d.has(a[h])) {
      const p = g.get(i[c]), A = p !== void 0 ? r[p] : null;
      if (A === null) {
        const E = m(t, r[u]);
        $(E, o[c]), l[c] = E;
      } else l[c] = $(A, o[c]), m(t, r[u], A), r[p] = null;
      c++;
    } else v(r[h]), h--;
    else v(r[u]), u++;
    for (; c <= f; ) {
      const p = m(t, l[f + 1]);
      $(p, o[c]), l[c++] = p;
    }
    for (; u <= h; ) {
      const p = r[u++];
      p !== null && v(p);
    }
    return this.ut = i, H(t, l), b;
  }
});
export {
  it as CSSResult,
  at as LitElement,
  lt as ReactiveElement,
  ut as _$LE,
  U as _$LH,
  ct as adoptStyles,
  tt as classMap,
  dt as css,
  Q as customElement,
  R as defaultConverter,
  Z as eventOptions,
  ht as getCompatibleStyle,
  ft as html,
  st as ifDefined,
  F as isServer,
  pt as mathml,
  b as noChange,
  M as notEqual,
  P as nothing,
  k as property,
  G as query,
  J as queryAll,
  V as queryAssignedElements,
  X as queryAssignedNodes,
  K as queryAsync,
  $t as render,
  rt as repeat,
  O as standardProperty,
  W as state,
  et as styleMap,
  yt as supportsAdoptingStyleSheets,
  mt as svg,
  gt as unsafeCSS
};
