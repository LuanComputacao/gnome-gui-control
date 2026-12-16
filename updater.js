/* exported checkAndUpdate */

const {Gio} = imports.gi;
const Main = imports.ui.main;

const PYTHON_UPDATER_SCRIPT = `
import json
import os
import re
import subprocess
import sys
import tempfile
import urllib.error
import urllib.request

repo = sys.argv[1].strip()
current_ver = int(sys.argv[2]) if len(sys.argv) > 2 and sys.argv[2].isdigit() else 1
current_ver_name = sys.argv[3].strip() if len(sys.argv) > 3 else ""

if not re.match(r"^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$", repo):
    print("ERROR|Repositorio GitHub invalido")
    sys.exit(0)

def parse_semver(val):
    nums = [int(n) for n in re.findall(r"\\d+", val or "")]
    return tuple(nums) if nums else (0,)

api_url = f"https://api.github.com/repos/{repo}/releases/latest"
req = urllib.request.Request(
    api_url,
    headers={
        "Accept": "application/vnd.github+json",
        "User-Agent": "gnome-gui-control-updater",
    },
)

try:
    with urllib.request.urlopen(req, timeout=12) as resp:
        data = json.loads(resp.read().decode("utf-8"))
except urllib.error.HTTPError as exc:
    if exc.code == 404:
        print("NO_RELEASE")
    else:
        print(f"ERROR|HTTP {exc.code}")
    sys.exit(0)
except Exception as exc:
    print(f"ERROR|{exc}")
    sys.exit(0)

tag = (data.get("tag_name") or "").strip() or "unknown"
remote_tuple = parse_semver(tag)
local_tuple = parse_semver(current_ver_name) if current_ver_name else (current_ver,)

# Pad tuples for comparison
max_len = max(len(remote_tuple), len(local_tuple))
r_pad = remote_tuple + (0,) * (max_len - len(remote_tuple))
l_pad = local_tuple + (0,) * (max_len - len(local_tuple))

if r_pad <= l_pad:
    print(f"UP_TO_DATE|{tag}")
    sys.exit(0)

assets = data.get("assets") or []
zip_asset = next(
    (a for a in assets if (a.get("name") or "").endswith(".shell-extension.zip")),
    None,
)
if not zip_asset or not zip_asset.get("browser_download_url"):
    print(f"NO_ASSET|{tag}")
    sys.exit(0)

fd, tmp_zip = tempfile.mkstemp(prefix="gnome-gui-control-", suffix=".shell-extension.zip")
os.close(fd)

try:
    dl_req = urllib.request.Request(
        zip_asset["browser_download_url"],
        headers={"User-Agent": "gnome-gui-control-updater"},
    )
    with urllib.request.urlopen(dl_req, timeout=30) as resp, open(tmp_zip, "wb") as out:
        out.write(resp.read())

    res = subprocess.run(
        ["gnome-extensions", "install", "--force", tmp_zip],
        capture_output=True,
        text=True,
        timeout=20,
    )
    if res.returncode != 0:
        err = (res.stderr or res.stdout or "gnome-extensions install failed").strip()
        print(f"ERROR|{err}")
        sys.exit(0)

    print(f"UPDATED|{tag}")
except Exception as exc:
    print(f"ERROR|{exc}")
finally:
    try:
        os.remove(tmp_zip)
    except OSError:
        pass
`;

function checkAndUpdate(settings, metadata) {
    const repo = (settings ? settings.get_string('update-repo') : '') || 'luancomputacao/gnome-gui-control';
    const currentVersion = metadata && metadata.version ? String(metadata.version) : '1';
    const currentVersionName = metadata && metadata['version-name'] ? String(metadata['version-name']) : '';

    Main.notify('GNOME GUI Control', `Verificando atualizações em github.com/${repo}...`);

    try {
        const proc = Gio.Subprocess.new(
            ['/usr/bin/python3', '-c', PYTHON_UPDATER_SCRIPT, repo, currentVersion, currentVersionName],
            Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_PIPE
        );

        proc.communicate_utf8_async(null, null, (subproc, res) => {
            try {
                const [, stdout, stderr] = subproc.communicate_utf8_finish(res);
                const output = (stdout || '').trim();

                if (output.startsWith('UP_TO_DATE|')) {
                    const tag = output.split('|')[1] || '';
                    Main.notify('GNOME GUI Control', `Extensão já está na versão mais recente (${tag}).`);
                } else if (output === 'NO_RELEASE') {
                    Main.notify('GNOME GUI Control', `Nenhuma release publicada ainda em github.com/${repo}.`);
                } else if (output.startsWith('NO_ASSET|')) {
                    const tag = output.split('|')[1] || '';
                    Main.notify(
                        'GNOME GUI Control',
                        `Release ${tag} encontrada, mas sem arquivo .shell-extension.zip anexado.`
                    );
                } else if (output.startsWith('UPDATED|')) {
                    const tag = output.split('|')[1] || '';
                    Main.notify(
                        'GNOME GUI Control',
                        `Atualizado para ${tag}! Reinicie o GNOME Shell (Alt+F2 → r no X11) para aplicar.`
                    );
                } else {
                    const detail = output.startsWith('ERROR|')
                        ? output.slice(6)
                        : ((stderr || output || 'Erro desconhecido').trim());
                    Main.notify('GNOME GUI Control', `Falha ao atualizar: ${detail}`);
                }
            } catch (err) {
                logError(err, '[gnome-gui-control] Self-update failed');
                Main.notify('GNOME GUI Control', `Falha ao atualizar: ${err.message}`);
            }
        });
    } catch (e) {
        logError(e, '[gnome-gui-control] Could not start updater subprocess');
        Main.notify('GNOME GUI Control', `Falha ao iniciar atualização: ${e.message}`);
    }
}
