// تحويل عام للأرقام الغربية (0-9) إلى أرقام عربية-هندية (٠-٩) في كل البرنامج.
//
// لماذا MutationObserver: التطبيق فيه مئات المواضع لعرض أرقام (count, dates,
// percentages, IDs, …). بدل تعديل كل JSX، نراقب DOM ونحوّل تلقائياً.
//
// ما يُتجاوز:
// - <input>, <textarea>: ما يكتبه المستخدم يبقى Western (الباك-إند يتوقّع ذلك).
// - contenteditable.
// - <script>, <style>, <noscript>.
// - أي عنصر يحمل data-no-ar-digits (مهرب صريح).
//
// الـregex تشيك ‏يمنع إعادة المعالجة (لا أرقام Western = تجاوز سريع)، فلا
// لوب لا نهائي عند ما يستجيب المراقب لتغييره الخاص.

const MAP: Record<string, string> = {
  "0": "٠", "1": "١", "2": "٢", "3": "٣", "4": "٤",
  "5": "٥", "6": "٦", "7": "٧", "8": "٨", "9": "٩",
};

const SKIP_TAGS = new Set(["INPUT", "TEXTAREA", "SCRIPT", "STYLE", "NOSCRIPT"]);

function shouldSkip(el: Element | null): boolean {
  while (el) {
    if (SKIP_TAGS.has(el.tagName)) return true;
    if ((el as HTMLElement).isContentEditable) return true;
    if (el.hasAttribute && el.hasAttribute("data-no-ar-digits")) return true;
    el = el.parentElement;
  }
  return false;
}

function transformText(text: Text): void {
  if (shouldSkip(text.parentElement)) return;
  const v = text.data;
  if (!/[0-9]/.test(v)) return;             // already Arabic-Indic or non-numeric → skip
  text.data = v.replace(/[0-9]/g, (d) => MAP[d] ?? d);
}

function walk(node: Node): void {
  if (node.nodeType === Node.TEXT_NODE) {
    transformText(node as Text);
    return;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return;
  const el = node as Element;
  if (shouldSkip(el)) return;
  node.childNodes.forEach(walk);
}

let started = false;

export function startArDigits(root: HTMLElement = document.body): void {
  if (started) return;
  started = true;

  // Three-pass strategy to bullet-proof initial coverage:
  //   1. Immediate walk (catches sync-rendered React content).
  //   2. requestAnimationFrame walk (catches first-paint content if render
  //      committed after we set up).
  //   3. The MutationObserver picks up everything else thereafter.
  const observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.type === "childList") {
        m.addedNodes.forEach(walk);
      } else if (m.type === "characterData") {
        if (m.target.nodeType === Node.TEXT_NODE) {
          transformText(m.target as Text);
        }
      }
    }
  });
  observer.observe(root, { childList: true, subtree: true, characterData: true });

  walk(root);
  requestAnimationFrame(() => walk(root));
}

/** Manual one-shot converter for cases where caller controls a string directly. */
export function toAr(value: number | string | null | undefined): string {
  if (value == null) return "—";
  return String(value).replace(/[0-9]/g, (d) => MAP[d] ?? d);
}
