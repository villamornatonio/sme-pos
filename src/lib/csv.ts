const SPREADSHEET_FORMULA = /^[\t\r\n ]*[=+\-@]/;

function quote(value: string) {
  return `"${value.replaceAll('"', '""')}"`;
}

export function csvText(value: unknown) {
  const text = String(value ?? "");
  return quote(SPREADSHEET_FORMULA.test(text) ? `'${text}` : text);
}

export function csvNumber(value: unknown) {
  return quote(String(value ?? ""));
}
