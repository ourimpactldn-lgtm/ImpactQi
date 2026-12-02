function safeCsvCell(value) {
  const text = value == null ? "" : String(value);
  const neutralized = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${neutralized.replaceAll('"', '""')}"`;
}

export function serializeQuoteRequestsCsv(requests) {
  const columns = [
    ["Created", "created_at"],
    ["Name", "full_name"],
    ["Email", "email"],
    ["Organisation", "organisation"],
    ["Job title", "job_title"],
    ["Service", "service_required"],
    ["Team size", "team_size"],
    ["AI experience", "ai_experience"],
    ["Preferred date", "preferred_date"],
    ["Preferred time", "preferred_time"],
    ["Budget", "budget_range"],
    ["Additional information", "additional_information"],
    ["Status", "status"],
  ];
  const rows = [
    columns.map(([label]) => safeCsvCell(label)).join(","),
    ...requests.map((request) => columns.map(([, key]) => safeCsvCell(request[key])).join(",")),
  ];
  return `\uFEFF${rows.join("\r\n")}`;
}

export function downloadQuoteRequestsCsv(requests) {
  const content = serializeQuoteRequestsCsv(requests);
  const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `impactqi-quote-enquiries-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
