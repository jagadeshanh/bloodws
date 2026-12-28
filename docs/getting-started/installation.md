# Installation

## 1. Install the Blood Toolchain

BloodWS targets **Blood 0.0.22+**. For native AOT builds (`blood test` / `blood build --release`), install **Clang 16+** and `lld`.

```bash
curl -fsSLO https://github.com/anomalyco/blood/raw/HEAD/tools/install/install.sh
sh install.sh
export PATH="$HOME/.blood/bin:$PATH"
blood --version
```

## 2. Clone BloodWS

```bash
git clone https://github.com/jagadeshanh/bloodws.git
cd bloodws/server
blood check
blood test --engine vm
```

## 3. Use `blood_ws` as a Library Dependency

Add `blood_ws` to your application's `package.blood`:

```blood
package my_realtime_app {
    version: "0.1.0"
    edition: "2026"

    dependencies {
        blood_ws: {
            git: "https://github.com/jagadeshanh/bloodws"
            tag: "v1.0.0"
        }
    }
}
```

## 4. Preview Documentation Locally (Optional)

```bash
pip install -r docs/requirements.txt
mkdocs serve
# Open http://127.0.0.1:8000
```
