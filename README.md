# dnsutils

host, dig and hostname for Windows, in the formats of BIND and net-tools, written in JScript.

| field | value |
|---|---|
| kind | cli |
| version | 0.2.1 |
| category | net |
| bin | `dig` `host` `hostname` |
| src | `dnsutils.js` `dnsutils.wsf` |
| depends | `jslib` |
| license | MIT |

```bat
host github.com
host -t MX gmail.com
host 8.8.8.8
dig +short example.com AAAA
dig @1.1.1.1 example.com MX +noall +answer
dig -x 140.82.121.4
hostname -f
hostname -I
```

All three commands are in `src/dnsutils.js`, on [jslib][]; batget installs the sources together with jslib; CI also packs each into one `.bat` file with [batpak][] for use without banix. `host` and `dig` ask through `nslookup -debug`, which every Windows has, and print what it answers in the formats of BIND.

A package of [banix](https://github.com/slnknrr-dev/banix-system-in-batchfile-for-sysadmin), a Unix-like userland for Windows written in batch.

## Commands

| command | options |
|---|---|
| `host` | `-t TYPE`, `-a`, `-v`, `-W SECONDS`, `NAME [SERVER]`; an address asks for its PTR; without `-t`, A, AAAA and MX; exit 1 when the name does not exist |
| `dig` | `@SERVER`, `NAME [TYPE]`, `-t TYPE`, `-x ADDRESS`, `+short`, `+[no]all`, `+[no]answer`, `+[no]question`, `+[no]authority`, `+[no]additional`, `+[no]stats`, `+[no]cmd`, `+[no]comments`, `+time=T` |
| `hostname` | `-s -f -d -i -I`; `hostname NAME` renames the computer (elevated, after a restart) |

Types: A, AAAA, MX, NS, CNAME, TXT, SOA, PTR, SRV, ANY. Every command has `--help` and `--version`.

## Limitations

- Flags of the answer (`aa`, `ad`), the class of records other than IN, DNSSEC and TCP queries are not there: nslookup does not show them.
- Every query starts `nslookup`; a slow default server makes every query slow, and `@SERVER` helps.

## Install

```bat
batget install dnsutils
```

Without banix, download the `.bat` files from the [latest release](https://github.com/slnknrr-dev/dnsutils-cli-in-jscript-for-pm_batget/releases/latest) and put them on `PATH`.

## Status

Works. The test in `test/` runs in CI against the sources and against the packs; it asks 1.1.1.1.

## License

MIT, see [LICENSE.md](LICENSE.md). По-русски: [README_RU.md](README_RU.md).

[jslib]: https://github.com/slnknrr-dev/jslib-lib-in-jscript-for-pm_batget
[batpak]: https://github.com/slnknrr-dev/batpak-cli-in-batchfile-for-pm_batget
