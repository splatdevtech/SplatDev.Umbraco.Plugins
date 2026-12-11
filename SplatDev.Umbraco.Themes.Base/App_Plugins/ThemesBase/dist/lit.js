import { E as _, A as q, j as x } from "./chunks/state-CxhrYE5D.js";
import { c as Y, a as tt, y as et, d as st, S as nt, i as rt, t as ot, u as it, e as lt, b as at, T as ut, f as ct, n as dt, D as ht, g as ft, r as $t, h as pt, w as yt, k as mt } from "./chunks/state-CxhrYE5D.js";
/**
 * @license
 * Copyright 2022 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const O = !1;
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
function P(t) {
  return (e, s) => {
    const r = typeof e == "function" ? e : e[s];
    Object.assign(r, t);
  };
}
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const y = (t, e, s) => (s.configurable = !0, s.enumerable = !0, Reflect.decorate && typeof e != "object" && Object.defineProperty(t, e, s), s);
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
function H(t, e) {
  return (s, r, n) => {
    const o = (i) => {
      var a;
      return ((a = i.renderRoot) == null ? void 0 : a.querySelector(t)) ?? null;
    };
    if (e) {
      const { get: i, set: a } = typeof r == "object" ? s : n ?? (() => {
        const l = Symbol();
        return { get() {
          return this[l];
        }, set(d) {
          this[l] = d;
        } };
      })();
      return y(s, r, { get() {
        let l = i.call(this);
        return l === void 0 && (l = o(this), (l !== null || this.hasUpdated) && a.call(this, l)), l;
      } });
    }
    return y(s, r, { get() {
      return o(this);
    } });
  };
}
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
let M;
function N(t) {
  return (e, s) => y(e, s, { get() {
    return (this.renderRoot ?? M ?? (M = document.createDocumentFragment())).querySelectorAll(t);
  } });
}
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
function z(t) {
  return (e, s) => y(e, s, { async get() {
    var r;
    return await this.updateComplete, ((r = this.renderRoot) == null ? void 0 : r.querySelector(t)) ?? null;
  } });
}
/**
 * @license
 * Copyright 2021 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
function F(t) {
  return (e, s) => {
    const { slot: r, selector: n } = t ?? {}, o = "slot" + (r ? `[name=${r}]` : ":not([name])");
    return y(e, s, { get() {
      var l;
      const i = (l = this.renderRoot) == null ? void 0 : l.querySelector(o), a = (i == null ? void 0 : i.assignedElements(t)) ?? [];
      return n === void 0 ? a : a.filter((d) => d.matches(n));
    } });
  };
}
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
function Q(t) {
  return (e, s) => {
    const { slot: r } = t ?? {}, n = "slot" + (r ? `[name=${r}]` : ":not([name])");
    return y(e, s, { get() {
      var i;
      const o = (i = this.renderRoot) == null ? void 0 : i.querySelector(n);
      return (o == null ? void 0 : o.assignedNodes(t)) ?? [];
    } });
  };
}
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const b = { ATTRIBUTE: 1, CHILD: 2 }, S = (t) => (...e) => ({ _$litDirective$: t, values: e });
let E = class {
  constructor(e) {
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  _$AT(e, s, r) {
    this._$Ct = e, this._$AM = s, this._$Ci = r;
  }
  _$AS(e, s) {
    return this.update(e, s);
  }
  update(e, s) {
    return this.render(...s);
  }
};
/**
 * @license
 * Copyright 2018 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const Z = S(class extends E {
  constructor(t) {
    var e;
    if (super(t), t.type !== b.ATTRIBUTE || t.name !== "class" || ((e = t.strings) == null ? void 0 : e.length) > 2) throw Error("`classMap()` can only be used in the `class` attribute and must be the only part in the attribute.");
  }
  render(t) {
    return " " + Object.keys(t).filter((e) => t[e]).join(" ") + " ";
  }
  update(t, [e]) {
    var r, n;
    if (this.st === void 0) {
      this.st = /* @__PURE__ */ new Set(), t.strings !== void 0 && (this.nt = new Set(t.strings.join(" ").split(/\s/).filter((o) => o !== "")));
      for (const o in e) e[o] && !((r = this.nt) != null && r.has(o)) && this.st.add(o);
      return this.render(e);
    }
    const s = t.element.classList;
    for (const o of this.st) o in e || (s.remove(o), this.st.delete(o));
    for (const o in e) {
      const i = !!e[o];
      i === this.st.has(o) || (n = this.nt) != null && n.has(o) || (i ? (s.add(o), this.st.add(o)) : (s.remove(o), this.st.delete(o)));
    }
    return _;
  }
});
/**
 * @license
 * Copyright 2018 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const j = "important", k = " !" + j, G = S(class extends E {
  constructor(t) {
    var e;
    if (super(t), t.type !== b.ATTRIBUTE || t.name !== "style" || ((e = t.strings) == null ? void 0 : e.length) > 2) throw Error("The `styleMap` directive must be used in the `style` attribute and must be the only part in the attribute.");
  }
  render(t) {
    return Object.keys(t).reduce((e, s) => {
      const r = t[s];
      return r == null ? e : e + `${s = s.includes("-") ? s : s.replace(/(?:^(webkit|moz|ms|o)|)(?=[A-Z])/g, "-$&").toLowerCase()}:${r};`;
    }, "");
  }
  update(t, [e]) {
    const { style: s } = t.element;
    if (this.ft === void 0) return this.ft = new Set(Object.keys(e)), this.render(e);
    for (const r of this.ft) e[r] == null && (this.ft.delete(r), r.includes("-") ? s.removeProperty(r) : s[r] = null);
    for (const r in e) {
      const n = e[r];
      if (n != null) {
        this.ft.add(r);
        const o = typeof n == "string" && n.endsWith(k);
        r.includes("-") || o ? s.setProperty(r, o ? n.slice(0, -11) : n, o ? j : "") : s[r] = n;
      }
    }
    return _;
  }
});
/**
 * @license
 * Copyright 2018 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const J = (t) => t ?? q;
/**
 * @license
 * Copyright 2020 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const { I: B } = x, C = (t) => t, R = () => document.createComment(""), m = (t, e, s) => {
  var o;
  const r = t._$AA.parentNode, n = e === void 0 ? t._$AB : e._$AA;
  if (s === void 0) {
    const i = r.insertBefore(R(), n), a = r.insertBefore(R(), n);
    s = new B(i, a, t, t.options);
  } else {
    const i = s._$AB.nextSibling, a = s._$AM, l = a !== t;
    if (l) {
      let d;
      (o = s._$AQ) == null || o.call(s, t), s._$AM = t, s._$AP !== void 0 && (d = t._$AU) !== a._$AU && s._$AP(d);
    }
    if (i !== n || l) {
      let d = s._$AA;
      for (; d !== i; ) {
        const A = C(d).nextSibling;
        C(r).insertBefore(d, n), d = A;
      }
    }
  }
  return s;
}, p = (t, e, s = t) => (t._$AI(e, s), t), U = {}, I = (t, e = U) => t._$AH = e, L = (t) => t._$AH, v = (t) => {
  t._$AR(), t._$AA.remove();
};
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const T = (t, e, s) => {
  const r = /* @__PURE__ */ new Map();
  for (let n = e; n <= s; n++) r.set(t[n], n);
  return r;
}, K = S(class extends E {
  constructor(t) {
    if (super(t), t.type !== b.CHILD) throw Error("repeat() can only be used in text expressions");
  }
  dt(t, e, s) {
    let r;
    s === void 0 ? s = e : e !== void 0 && (r = e);
    const n = [], o = [];
    let i = 0;
    for (const a of t) n[i] = r ? r(a, i) : i, o[i] = s(a, i), i++;
    return { values: o, keys: n };
  }
  render(t, e, s) {
    return this.dt(t, e, s).values;
  }
  update(t, [e, s, r]) {
    const n = L(t), { values: o, keys: i } = this.dt(e, s, r);
    if (!Array.isArray(n)) return this.ut = i, o;
    const a = this.ut ?? (this.ut = []), l = [];
    let d, A, u = 0, h = n.length - 1, c = 0, f = o.length - 1;
    for (; u <= h && c <= f; ) if (n[u] === null) u++;
    else if (n[h] === null) h--;
    else if (a[u] === i[c]) l[c] = p(n[u], o[c]), u++, c++;
    else if (a[h] === i[f]) l[f] = p(n[h], o[f]), h--, f--;
    else if (a[u] === i[f]) l[f] = p(n[u], o[f]), m(t, l[f + 1], n[u]), u++, f--;
    else if (a[h] === i[c]) l[c] = p(n[h], o[c]), m(t, n[u], n[h]), h--, c++;
    else if (d === void 0 && (d = T(i, c, f), A = T(a, u, h)), d.has(a[u])) if (d.has(a[h])) {
      const $ = A.get(i[c]), g = $ !== void 0 ? n[$] : null;
      if (g === null) {
        const w = m(t, n[u]);
        p(w, o[c]), l[c] = w;
      } else l[c] = p(g, o[c]), m(t, n[u], g), n[$] = null;
      c++;
    } else v(n[h]), h--;
    else v(n[u]), u++;
    for (; c <= f; ) {
      const $ = m(t, l[f + 1]);
      p($, o[c]), l[c++] = $;
    }
    for (; u <= h; ) {
      const $ = n[u++];
      $ !== null && v($);
    }
    return this.ut = i, I(t, l), _;
  }
});
export {
  Y as CSSResult,
  tt as LitElement,
  et as ReactiveElement,
  st as _$LE,
  x as _$LH,
  nt as adoptStyles,
  Z as classMap,
  rt as css,
  ot as customElement,
  it as defaultConverter,
  P as eventOptions,
  lt as getCompatibleStyle,
  at as html,
  J as ifDefined,
  O as isServer,
  ut as mathml,
  _ as noChange,
  ct as notEqual,
  q as nothing,
  dt as property,
  H as query,
  N as queryAll,
  F as queryAssignedElements,
  Q as queryAssignedNodes,
  z as queryAsync,
  ht as render,
  K as repeat,
  ft as standardProperty,
  $t as state,
  G as styleMap,
  pt as supportsAdoptingStyleSheets,
  yt as svg,
  mt as unsafeCSS
};
