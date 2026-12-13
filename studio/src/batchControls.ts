declare const __API_ORIGIN__: string;
export const base = __API_ORIGIN__ + "/api/import-batches";
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, text = "") {
  const e = document.createElement(tag);
  e.textContent = text;
  return e;
}
let labelNumber = 0;
export function label(text: string, input: HTMLElement) {
  const wrapper = el("label"), caption = el("span", text);
  caption.id = "batch-label-" + ++labelNumber;
  input.setAttribute("aria-labelledby", caption.id);
  wrapper.append(caption, input);
  return wrapper;
}
export function select(values: string[], all = "") {
  const field = el("select");
  if (all) field.add(new Option(all, ""));
  for (const v of values) field.add(new Option(v, v));
  return field;
}
export function button(text: string, click: () => void) {
  const b = el("button", text);
  b.onclick = click;
  return b;
}
export async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(base + path, options);
  const body = await res.json();
  if (!res.ok) throw Error(body.error || res.statusText);
  return body;
}
export function change<T = unknown>(path: string, body: unknown) {
  return request<T>(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
}
