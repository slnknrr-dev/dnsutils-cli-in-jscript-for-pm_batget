# dnsutils

host, dig и hostname для Windows, в форматах BIND и net-tools, на JScript.

| field | value |
|---|---|
| kind | cli |
| version | 0.2.0 |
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

Все три команды — в `src/dnsutils.js`, на [jslib][]; batget ставит исходники вместе с jslib; CI ещё упаковывает каждую в один `.bat` с помощью [batpak][] для работы без banix. `host` и `dig` спрашивают через `nslookup -debug`, который есть в любой Windows, и печатают ответ в форматах BIND.

Пакет [banix](https://github.com/slnknrr-dev/banix-system-in-batchfile-for-sysadmin) — Unix-подобного окружения для Windows на batch.

## Команды

| команда | опции |
|---|---|
| `host` | `-t ТИП`, `-a`, `-v`, `-W СЕКУНДЫ`, `ИМЯ [СЕРВЕР]`; для адреса спрашивает PTR; без `-t` — A, AAAA и MX; код 1, если имени нет |
| `dig` | `@СЕРВЕР`, `ИМЯ [ТИП]`, `-t ТИП`, `-x АДРЕС`, `+short`, `+[no]all`, `+[no]answer`, `+[no]question`, `+[no]authority`, `+[no]additional`, `+[no]stats`, `+[no]cmd`, `+[no]comments`, `+time=T` |
| `hostname` | `-s -f -d -i -I`; `hostname ИМЯ` переименовывает компьютер (нужны права администратора, действует после перезагрузки) |

Типы: A, AAAA, MX, NS, CNAME, TXT, SOA, PTR, SRV, ANY. У каждой команды есть `--help` и `--version`.

## Ограничения

- Флагов ответа (`aa`, `ad`), классов записей кроме IN, DNSSEC и запросов по TCP нет: nslookup их не показывает.
- Каждый запрос запускает `nslookup`; медленный сервер по умолчанию замедляет каждый запрос, помогает `@СЕРВЕР`.

## Установка

```bat
batget install dnsutils
```

Без banix скачайте `.bat` из [последнего релиза](https://github.com/slnknrr-dev/dnsutils-cli-in-jscript-for-pm_batget/releases/latest) и положите в `PATH`.

## Состояние

Работает. Тест из `test/` гоняется в CI на исходниках и на паках; он спрашивает 1.1.1.1.

## Лицензия

MIT, см. [LICENSE.md](LICENSE.md). English: [README.md](README.md).

[jslib]: https://github.com/slnknrr-dev/jslib-lib-in-jscript-for-pm_batget
[batpak]: https://github.com/slnknrr-dev/batpak-cli-in-batchfile-for-pm_batget
