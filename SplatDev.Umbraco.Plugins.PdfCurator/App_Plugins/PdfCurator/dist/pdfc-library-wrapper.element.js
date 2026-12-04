import { customElement as c } from "@umbraco-cms/backoffice/external/lit";
import { P as s } from "./chunks/pdfc-section-wrapper-DlgooSWZ.js";
var f = Object.getOwnPropertyDescriptor, i = (a, p, o, n) => {
  for (var r = n > 1 ? void 0 : n ? f(p, o) : p, e = a.length - 1, l; e >= 0; e--)
    (l = a[e]) && (r = l(r) || r);
  return r;
};
let t = class extends s {
  get headline() {
    return "Library";
  }
  get componentTag() {
    return "pdfc-library-browser";
  }
};
t = i([
  c("pdfc-library-wrapper")
], t);
const b = t;
export {
  t as PdfcLibraryWrapperElement,
  b as default
};
//# sourceMappingURL=pdfc-library-wrapper.element.js.map
