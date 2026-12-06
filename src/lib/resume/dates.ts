const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function fmtDate(value: string) {
  const iso = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(value);
  return iso ? `${MONTHS[Number(iso[2]) - 1]} ${iso[1]}` : value;
}

export function fmtRange(start: string, end: string, current = false) {
  return [fmtDate(start), current ? "Present" : fmtDate(end)].filter(Boolean).join(" – ");
}
