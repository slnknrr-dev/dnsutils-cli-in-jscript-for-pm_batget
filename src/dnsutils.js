// dnsutils: host, dig and hostname for Windows, in JScript, on jslib. DNS queries go through nslookup -debug.
var PKG = "dnsutils", VERSION = "0.1.0";

var TYPES = ["A", "AAAA", "MX", "NS", "CNAME", "TXT", "SOA", "PTR", "SRV", "CAA", "ANY"];
function reverseName(ip) {
  if (/^[0-9.]+$/.test(ip)) return ip.split(".").reverse().join(".") + ".in-addr.arpa";
  var parts = ip.split("::"), left = parts[0] ? parts[0].split(":") : [], right = parts.length > 1 && parts[1] ? parts[1].split(":") : [], fill = [];
  for (var i = 0; i < 8 - left.length - right.length; i++) fill.push("0");
  var groups = left.concat(parts.length > 1 ? fill : [], right), hex = "";
  for (i = 0; i < groups.length; i++) hex += pad0(groups[i], 4);
  return hex.split("").reverse().join(".") + ".ip6.arpa";
}
function isIP(s) { return /^[0-9]{1,3}(\.[0-9]{1,3}){3}$/.test(s) || /^[0-9a-f:]+:[0-9a-f:]*$/i.test(s); }
function dot(n) { return /\.$/.test(n) ? n : n + "."; }

// one query: { status, server, records: [{ sect, name, ttl, type, data }] , time }
function query(name, type, server, timeout) {
  var r1 = query1(name, type, server, timeout);
  return r1.status == "TIMEOUT" ? query1(name, type, server, (timeout || 3) * 2) : r1;
}
function query1(name, type, server, timeout) {
  var t0 = new Date();
  var r = capture("\"%SystemRoot%\\System32\\nslookup.exe\" -debug -type=" + type + " -timeout=" + (timeout || 3) + " -retry=1 \"" + (name == "." ? name : dot(name)) + "\"" + (server ? " " + server : ""), "windows-1252");
  var lines = (r.out + "\n" + r.err).replace(/\r/g, "").split("\n"), res = { status: "NOERROR", server: "", records: [], time: new Date() - t0 }, sect = null, cur = null, i, m;
  var seenAnswer = false;
  for (i = 0; i < lines.length; i++) {
    var l = lines[i];
    if ((m = /^Server:\s+(.*)$/.exec(l))) { if (!res.server) res.server = trim(m[1]); continue; }
    if ((m = /^Address:\s+(.*)$/.exec(l)) && !sect) { res.serverAddr = trim(m[1]).replace(/#53$/, ""); continue; }
    // the last answer counts: a name tried with a search suffix first may fail before the real one
    if ((m = /rcode = ([A-Z]+)/.exec(l))) res.status = m[1] == "NOERROR" ? "NOERROR" : m[1];
    if (/timed[- ]out/i.test(l) && !seenAnswer) res.timeout = true;
    if (/^\s+(QUESTIONS|ANSWERS|AUTHORITY RECORDS|ADDITIONAL RECORDS):/.test(l)) {
      sect = /QUESTIONS/.test(l) ? null : /ANSWERS/.test(l) ? "ANSWER" : /AUTHORITY/.test(l) ? "AUTHORITY" : "ADDITIONAL";
      if (sect == "ANSWER") seenAnswer = true;
      continue;
    }
    if (/^-{5,}/.test(l)) { sect = null; continue; }
    if (!sect) continue;
    if ((m = /^\s+->\s+(\S+)/.exec(l))) { cur = { sect: sect, name: m[1], ttl: 0, type: "", data: "" }; res.records.push(cur); continue; }
    if (!cur) continue;
    var t = trim(l);
    if ((m = /^ttl = ([0-9]+)/.exec(t))) cur.ttl = +m[1];
    else if ((m = /^internet address = (.*)$/.exec(t))) { cur.type = "A"; cur.data = m[1]; }
    else if ((m = /^AAAA IPv6 address = (.*)$/.exec(t))) { cur.type = "AAAA"; cur.data = m[1]; }
    else if ((m = /^MX preference = ([0-9]+), mail exchanger = (.*)$/.exec(t))) { cur.type = "MX"; cur.data = m[1] + " " + dot(m[2]); }
    else if ((m = /^nameserver = (.*)$/.exec(t))) { cur.type = "NS"; cur.data = dot(m[1]); }
    else if ((m = /^canonical name = (.*)$/.exec(t))) { cur.type = "CNAME"; cur.data = dot(m[1]); }
    else if ((m = /^name = (.*)$/.exec(t))) { cur.type = "PTR"; cur.data = dot(m[1]); }
    else if (/^text =/.test(t)) { cur.type = "TXT"; cur.data = ""; }
    else if (cur.type == "TXT" && /^".*"$/.test(t)) cur.data += (cur.data ? " " : "") + t;
    else if ((m = /^primary name server = (.*)$/.exec(t))) { cur.type = "SOA"; cur.soa = [dot(m[1])]; }
    else if (cur.type == "SOA" && (m = /^responsible mail addr = (.*)$/.exec(t))) cur.soa[1] = dot(m[1]);
    else if (cur.type == "SOA" && (m = /^(serial|refresh|retry|expire|default TTL)\s*=\s*([0-9]+)/.exec(t))) { cur.soa.push(m[2]); cur.data = cur.soa.join(" "); }
    else if (/^SRV service location:/.test(t)) { cur.type = "SRV"; cur.srv = {}; }
    else if (cur.type == "SRV" && (m = /^(priority|weight|port|svr hostname)\s*=\s*(.*)$/.exec(t))) { cur.srv[m[1]] = m[2]; cur.data = (cur.srv.priority || 0) + " " + (cur.srv.weight || 0) + " " + (cur.srv.port || 0) + " " + dot(cur.srv["svr hostname"] || ""); }
  }
  // drop records nslookup printed for the server lookup itself
  var keep = [];
  for (i = 0; i < res.records.length; i++) if (res.records[i].type) keep.push(res.records[i]);
  res.records = keep;
  if (!keep.length && res.timeout && res.status == "NOERROR") res.status = "TIMEOUT";
  return res;
}

// ---------- host ----------
function host(args) {
  var g = getopt(args, { short: "t:avW:46CrT", long: { "help": ["help", 0], "version": ["version", 0] } });
  var type = null, all = false, verbose = false, wait = 3, i;
  for (i = 0; i < g.o.length; i++) {
    var k = g.o[i][0], v = g.o[i][1];
    if (k == "t") type = v.toUpperCase(); else if (k == "a") { all = true; type = "ANY"; } else if (k == "v") verbose = true; else if (k == "W") wait = num(v, "wait");
    else if (k == "help") printHelp([
      "Usage: host [-aTv] [-t type] [-W time] hostname [server]",
      "       -a is equivalent to -v -t ANY",
      "       -t specifies the query type (A AAAA MX NS CNAME TXT SOA PTR SRV ANY)",
      "       -v enables verbose output",
      "       -W specifies how long to wait for a reply",
      "",
      "Without -t, host asks for A, AAAA and MX, like BIND host. Queries go through nslookup."]);
    else if (k == "version") printVersion();
  }
  if (!g.rest.length) usageError("missing hostname");
  var name = g.rest[0], server = g.rest[1] || "";
  if (isIP(name)) { name = reverseName(name); if (!type) type = "PTR"; }
  if (server) { out("Using domain server:\r\nName: " + server + "\r\nAddress: " + server + "#53\r\nAliases: \r\n\r\n"); }
  var types = type ? [type] : ["A", "AAAA", "MX"], found = false, nx = false;
  for (var ti = 0; ti < types.length; ti++) {
    var r = query(name, types[ti], server, wait);
    if (r.status == "NXDOMAIN") { nx = true; break; }
    if (r.status == "TIMEOUT") { out(";; connection timed out; no servers could be reached\r\n"); return 1; }
    for (i = 0; i < r.records.length; i++) {
      var rec = r.records[i];
      if (rec.sect != "ANSWER") continue;
      found = true;
      var n = rec.name.replace(/\.$/, "");
      if (verbose) { out(dot(rec.name) + "\t" + rec.ttl + "\tIN\t" + rec.type + "\t" + rec.data + "\r\n"); continue; }
      if (rec.type == "A") out(n + " has address " + rec.data + "\r\n");
      else if (rec.type == "AAAA") out(n + " has IPv6 address " + rec.data + "\r\n");
      else if (rec.type == "MX") out(n + " mail is handled by " + rec.data + "\r\n");
      else if (rec.type == "CNAME") { if (types.length == 1 || ti == 0) out(n + " is an alias for " + rec.data + "\r\n"); }
      else if (rec.type == "NS") out(n + " name server " + rec.data + "\r\n");
      else if (rec.type == "PTR") out(n + " domain name pointer " + rec.data + "\r\n");
      else if (rec.type == "TXT") out(n + " descriptive text " + rec.data + "\r\n");
      else if (rec.type == "SOA") out(n + " has SOA record " + rec.data + "\r\n");
      else if (rec.type == "SRV") out(n + " has SRV record " + rec.data + "\r\n");
    }
  }
  if (nx) { out("Host " + g.rest[0] + " not found: 3(NXDOMAIN)\r\n"); return 1; }
  if (!found && type) out(g.rest[0] + " has no " + type + " record\r\n");
  return 0;
}

// ---------- dig ----------
function dig(args) {
  var server = "", name = null, type = null, short = false, rev = null, wait = 3, show = { cmd: true, comments: true, question: true, answer: true, authority: true, additional: true, stats: true }, i;
  for (i = 0; i < args.length; i++) {
    var a = args[i], m;
    if (a == "-h" || a == "--help") printHelp([
      "Usage:  dig [@server] [-t type] [-x addr] [name] [type] [+short] [+noall +answer] [+time=T]",
      "Query DNS servers through nslookup and print the answer in the format of BIND dig.",
      "",
      "  @server      the server to ask",
      "  -t type      A AAAA MX NS CNAME TXT SOA PTR SRV ANY (also as a word after the name)",
      "  -x addr      reverse lookup",
      "  +short       print only the data of the answers",
      "  +[no]all, +[no]answer, +[no]question, +[no]authority, +[no]additional, +[no]stats, +[no]cmd, +[no]comments",
      "  +time=T      seconds to wait"]);
    else if (a == "-v" || a == "--version") printVersion();
    else if (a.charAt(0) == "@") server = a.substr(1);
    else if (a == "-t") type = (args[++i] || "").toUpperCase();
    else if (a == "-x") { rev = args[++i]; }
    else if (a == "-4" || a == "-6") {}
    else if (a == "+short") short = true;
    else if ((m = /^\+time=([0-9]+)$/.exec(a))) wait = +m[1];
    else if ((m = /^\+(no)?(all|cmd|comments|question|answer|authority|additional|stats)$/.exec(a))) {
      if (m[2] == "all") { for (var k in show) show[k] = !m[1]; } else show[m[2]] = !m[1];
    }
    else if (/^\+/.test(a)) {}
    else if (has(TYPES, a.toUpperCase()) && name != null) type = a.toUpperCase();
    else if (name == null) name = a;
    else if (has(TYPES, a.toUpperCase())) type = a.toUpperCase();
    else { warn("too many names"); Quit(1); }
  }
  if (rev != null) { name = reverseName(rev); type = "PTR"; }
  if (name == null) { name = "."; type = type || "NS"; }
  type = type || "A";
  var r = query(name, type, server, wait);
  if (r.status == "TIMEOUT") { out(";; communications error: timed out\r\n;; no servers could be reached\r\n"); return 9; }
  var ans = [], auth = [], add = [];
  for (i = 0; i < r.records.length; i++) (r.records[i].sect == "ANSWER" ? ans : r.records[i].sect == "AUTHORITY" ? auth : add).push(r.records[i]);
  if (short) { for (i = 0; i < ans.length; i++) out(ans[i].data + "\r\n"); return 0; }
  function rr(x) { return padR(dot(x.name), 23) + " " + padR(x.ttl, 7) + " IN\t" + x.type + "\t" + x.data + "\r\n"; }
  if (show.cmd) out("\r\n; <<>> DiG " + VERSION + " (banix dnsutils) <<>> " + args.join(" ") + "\r\n");
  if (show.comments) {
    out(";; global options: +cmd\r\n;; Got answer:\r\n");
    out(";; ->>HEADER<<- opcode: QUERY, status: " + r.status + "\r\n");
    out(";; flags: qr rd ra; QUERY: 1, ANSWER: " + ans.length + ", AUTHORITY: " + auth.length + ", ADDITIONAL: " + add.length + "\r\n\r\n");
  }
  if (show.question) out(";; QUESTION SECTION:\r\n;" + padR(dot(name), 22) + " \tIN\t" + type + "\r\n\r\n");
  if (show.answer && ans.length) { if (show.comments) out(";; ANSWER SECTION:\r\n"); for (i = 0; i < ans.length; i++) out(rr(ans[i])); out("\r\n"); }
  if (show.authority && auth.length) { if (show.comments) out(";; AUTHORITY SECTION:\r\n"); for (i = 0; i < auth.length; i++) out(rr(auth[i])); out("\r\n"); }
  if (show.additional && add.length) { if (show.comments) out(";; ADDITIONAL SECTION:\r\n"); for (i = 0; i < add.length; i++) out(rr(add[i])); out("\r\n"); }
  if (show.stats) {
    out(";; Query time: " + r.time + " msec\r\n");
    out(";; SERVER: " + (r.serverAddr || server || "?") + "#53(" + (r.server || server || "?") + ") (UDP)\r\n");
    out(";; WHEN: " + strftime("%a %b %d %H:%M:%S %Z %Y", new Date()) + "\r\n\r\n");
  }
  return 0;
}

// ---------- hostname ----------
function hostname(args) {
  var g = getopt(args, { short: "fdisIAa", long: { "fqdn": ["f", 0], "long": ["f", 0], "domain": ["d", 0], "ip-address": ["i", 0], "short": ["s", 0],
    "all-ip-addresses": ["I", 0], "all-fqdns": ["A", 0], "alias": ["a", 0], "help": ["help", 0], "version": ["version", 0] } });
  var mode = "name", i;
  for (i = 0; i < g.o.length; i++) {
    var k = g.o[i][0];
    if (k == "f" || k == "A") mode = "fqdn"; else if (k == "d") mode = "domain"; else if (k == "i" || k == "I") mode = "ip"; else if (k == "s") mode = "short"; else if (k == "a") mode = "alias";
    else if (k == "help") printHelp([
      "Usage: hostname [-s|-f|-d|-i|-I] | hostname NAME",
      "Show or set the name of this computer.",
      "",
      "  -s, --short             short host name",
      "  -f, --fqdn, --long      long host name (FQDN)",
      "  -d, --domain            DNS domain name",
      "  -i, -I, --ip-address    addresses of the host",
      "",
      "Setting a NAME needs an elevated console and takes effect after a restart."]);
    else if (k == "version") printVersion();
  }
  var cs = wmiQuery("SELECT Name,DNSHostName,Domain,PartOfDomain FROM Win32_ComputerSystem")[0];
  if (g.rest.length) {
    if (!isAdmin()) { warn("you must be root to change the host name"); return 1; }
    var rc = wmiQuery("SELECT * FROM Win32_ComputerSystem")[0].Rename(g.rest[0]);
    if (rc) { warn("the host name could not be set (error " + rc + ")"); return 1; }
    say(PROG + ": the new host name takes effect after a restart");
    return 0;
  }
  var short = cs.DNSHostName || cs.Name || env("COMPUTERNAME"), dom = "";
  var nic = wmiQuery("SELECT DNSDomain,IPAddress FROM Win32_NetworkAdapterConfiguration WHERE IPEnabled=TRUE");
  if (cs.PartOfDomain) dom = cs.Domain; else for (i = 0; i < nic.length; i++) if (nic[i].DNSDomain && !dom) dom = nic[i].DNSDomain;
  if (mode == "name" || mode == "short" || mode == "alias") out(short + "\r\n");
  else if (mode == "fqdn") out(short + (dom ? "." + dom : "") + "\r\n");
  else if (mode == "domain") out(dom + "\r\n");
  else {
    var ips = [];
    for (i = 0; i < nic.length; i++) if (nic[i].IPAddress != null) { var a = new VBArray(nic[i].IPAddress).toArray(); for (var j = 0; j < a.length; j++) if (!/^fe80:/i.test(a[j])) ips.push(a[j]); }
    out(ips.join(" ") + " \r\n");
  }
  return 0;
}

function main(cmd) { jsMain(cmd, { host: host, dig: dig, hostname: hostname }); }
