import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import ts from "typescript";
import type { Plugin } from "vite";

const virtualId = "virtual:cutlane-interface-messages";
const runtime = "/src/interface-language.ts";
const attributes = new Set(["aria-label", "aria-description", "title", "alt", "placeholder", "label", "help", "description"]);

function textChildren(value: string) {
  const lines = value.split(/\r\n|\n|\r/);
  const last = lines.findLastIndex((line) => /[^ \t]/.test(line));
  return lines.map((line, index) => {
    line = line.replaceAll("\t", " ");
    if (index > 0) line = line.replace(/^ +/, "");
    if (index < lines.length - 1) line = line.replace(/ +$/, "");
    return line && index !== last ? line + " " : line;
  }).join("");
}

function textKey(value: string) {
  const key = value.trim();
  return /[A-Za-z]{2}/.test(key) && !/^https?:\/\//.test(key) ? key : undefined;
}

function htmlText(value: string) {
  return value.replace(/&(?:amp|quot|apos|lt|gt|nbsp|#\d+|#x[0-9a-f]+);/gi, (encoded) => {
    const named: Record<string, string> = { "&amp;": "&", "&quot;": '"', "&apos;": "'", "&lt;": "<", "&gt;": ">", "&nbsp;": "\u00a0" };
    if (Object.hasOwn(named, encoded)) return named[encoded];
    if (!encoded.startsWith("&#")) return encoded;
    const hex = encoded.startsWith("&#x");
    const code = Number.parseInt(encoded.slice(hex ? 3 : 2, -1), hex ? 16 : 10);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : encoded;
  });
}

function scan(source: string, id: string, messages: Set<string>, rewrite: boolean) {
  const file = ts.createSourceFile(id, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const edits: { start: number; end: number; text: string }[] = [];
  const apply = (value: string, start: number, end: number, wrapper: boolean, preserveEdges = false) => {
    const key = textKey(value);
    if (!key) return;
    messages.add(key);
    if (!rewrite) return;
    const call = `__cutlaneInterfaceMessage(${JSON.stringify(key)})`;
    const prefix = preserveEdges ? value.match(/^\s*/)?.[0] : "";
    const suffix = preserveEdges ? value.match(/\s*$/)?.[0] : "";
    const parts = [prefix && JSON.stringify(prefix), call, suffix && JSON.stringify(suffix)].filter(Boolean);
    const expression = parts.join(" + ");
    edits.push({ start, end, text: wrapper ? `{${expression}}` : expression });
  };

  function expression(node: ts.Expression) {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      apply(node.text, node.getStart(file), node.end, false, true);
    } else if (ts.isTemplateExpression(node)) {
      const fields = node.templateSpans.map((span) => span.expression.getText(file));
      const value = node.head.text + node.templateSpans.map((span, index) => `{${index}}${span.literal.text}`).join("");
      const key = textKey(value);
      if (key) {
        messages.add(key);
        if (rewrite) edits.push({ start: node.getStart(file), end: node.end,
          text: `__cutlaneInterfaceMessage(${JSON.stringify(value)}, [${fields.join(", ")}])` });
      }
    } else if (ts.isConditionalExpression(node)) {
      expression(node.whenTrue);
      expression(node.whenFalse);
    } else if (ts.isParenthesizedExpression(node)) {
      expression(node.expression);
    } else if (ts.isBinaryExpression(node) &&
      [ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.AmpersandAmpersandToken].includes(node.operatorToken.kind)) {
      expression(node.right);
    }
  }

  function visit(node: ts.Node) {
    if (ts.isJsxElement(node) && node.openingElement.tagName.getText(file) === "option" &&
      !node.openingElement.attributes.properties.some((prop) => ts.isJsxAttribute(prop) && prop.name.getText(file) === "value") &&
      node.children.length === 1 && ts.isJsxText(node.children[0])) {
      // HTML and the custom Select both use a label as the implicit value.
      // Store its original value before translating the visible text.
      const value = htmlText(textChildren(node.children[0].getFullText(file)));
      if (rewrite && textKey(value)) edits.push({ start: node.openingElement.end - 1,
        end: node.openingElement.end - 1, text: ` value={${JSON.stringify(value)}}` });
    }
    if (ts.isJsxText(node)) {
      apply(htmlText(textChildren(node.getFullText(file))), node.getFullStart(), node.end, true, true);
    } else if (ts.isJsxAttribute(node) && attributes.has(node.name.getText(file))) {
      if (node.initializer && ts.isStringLiteral(node.initializer)) {
        apply(htmlText(node.initializer.text), node.initializer.getStart(file), node.initializer.end, true);
      } else if (node.initializer && ts.isJsxExpression(node.initializer) && node.initializer.expression) {
        expression(node.initializer.expression);
      }
    } else if (ts.isJsxExpression(node) && (ts.isJsxElement(node.parent) || ts.isJsxFragment(node.parent)) && node.expression) {
      expression(node.expression);
    } else if (ts.isCallExpression(node) && node.expression.getText(file) === "t" &&
      node.arguments.length === 1 && ts.isStringLiteral(node.arguments[0])) {
      const key = textKey(node.arguments[0].text);
      if (key) messages.add(key);
    }
    ts.forEachChild(node, visit);
  }
  visit(file);
  if (!edits.length) return undefined;
  let result = source;
  for (const { start, end, text } of edits.sort((a, b) => b.start - a.start)) {
    result = result.slice(0, start) + text + result.slice(end);
  }
  return `import { translatedUiText as __cutlaneInterfaceMessage } from ${JSON.stringify(runtime)};\n${result}`;
}

export function interfaceMessages(): Plugin {
  let root = "";
  return {
    name: "cutlane-interface-messages",
    enforce: "pre",
    configResolved(config) { root = resolve(config.root, "src"); },
    resolveId(id) { return id === virtualId ? "\0" + id : undefined; },
    load(id) {
      if (id !== "\0" + virtualId) return undefined;
      const messages = new Set<string>();
      for (const name of readdirSync(root, { recursive: true }).map(String).filter((path) => path.endsWith(".tsx"))) {
        const file = join(root, name);
        this.addWatchFile(file);
        scan(readFileSync(file, "utf8"), file, messages, false);
      }
      return `export default ${JSON.stringify([...messages].sort())};`;
    },
    transform(source, id) {
      if (!id.endsWith(".tsx") || !id.startsWith(root)) return undefined;
      return scan(source, id, new Set(), true);
    },
  };
}
