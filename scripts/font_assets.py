"""Verify pinned font sources and stage only the fonts allowed for each target."""

from hashlib import file_digest
from os import environ
from pathlib import Path, PurePosixPath
from shutil import copyfileobj
import subprocess
from sys import argv, executable
from tempfile import NamedTemporaryFile, gettempdir
from time import monotonic, sleep
from urllib.request import Request, urlopen
from zipfile import ZipFile


GITHUB_RAW = "https://raw.githubusercontent.com/"
NOTO = GITHUB_RAW + "notofonts/noto-cjk/523d033d6cb47f4a80c58a35753646f5c3608a78/"
JETBRAINS = GITHUB_RAW + "JetBrains/JetBrainsMono/cd5227bd1f61dff3bbd6c814ceaf7ffd95e947d9/"
SYMBOLS = GITHUB_RAW + "google/material-design-icons/10ecc14790612ca8fd164e3f4ffe9c16fc50d5b7/"

OPEN_FILES = {
    "NotoSansCJKsc-Regular.otf": (
        NOTO + "Sans/OTF/SimplifiedChinese/NotoSansCJKsc-Regular.otf",
        "2c76254f6fc379fddfce0a7e84fb5385bb135d3e399294f6eeb6680d0365b74b",
        16_437_364,
    ),
    "NotoSansCJKtc-Regular.otf": (
        NOTO + "Sans/OTF/TraditionalChinese/NotoSansCJKtc-Regular.otf",
        "dce08bd4fd91aa8aa76ed8fea4b694c2dfb8550f67871e326843212ddbeb88b4",
        16_435_884,
    ),
    "NotoSansCJK-OFL.txt": (NOTO + "LICENSE", "6a73f9541c2de74158c0e7cf6b0a58ef774f5a780bf191f2d7ec9cc53efe2bf2", 4_301),
    "JetBrainsMono.woff2": (
        JETBRAINS + "fonts/webfonts/JetBrainsMono-Regular.woff2",
        "a9cb1cd82332b23a47e3a1239d25d13c86d16c4220695e34b243effa999f45f2",
        92_164,
    ),
    "JetBrainsMono-OFL.txt": (JETBRAINS + "OFL.txt", "30f0c136e3c88e422d0791acd97238870f9054a9729bc34cf2ff0d4ed8cac4ad", 4_399),
    "MaterialSymbolsRounded-Close.woff2": (
        "https://fonts.gstatic.com/l/font?kit=syl0-zNym6YjUruM-QrEh7-nyTnjDwKNJ_190FjpZIvDmUSVOK7BDB_"
        "Qb9vUSzq3wzLK-P0J-V_Zs-QtQth3-jOcbTCVpeRL2w5rwZu2rIelXxeRKfsHdcF541MqS91y6Q"
        "&skey=70ddea8fe54d532e&v=v390",
        "f6377f3cb5dca92b2ae6d4e4ddb828858d17fb98271fbda0a5c299227e35888e",
        1_104,
    ),
    "MaterialSymbols-Apache.txt": (
        SYMBOLS + "LICENSE", "58d1e17ffe5109a7ae296caafcadfdbe6a7d176f0bc4ab01e12a689b0499d8bd", 11_357,
    ),
}
FONT_DIR = Path("public/fonts")
OPEN_STYLESHEET = Path("public/stylesheets/oreki-open-fonts.css")
NATIVE_STYLESHEET = Path("public/stylesheets/oreki-native-fonts.css")
HTML_INSERTION_POINT = '  <link rel="stylesheet" href="./public/stylesheets/oreki-typography.css">\n'
DOWNLOAD_SETUP_SECONDS = 30
MIN_DOWNLOAD_SECONDS = 300
MAX_DOWNLOAD_SECONDS = 600
MIN_DOWNLOAD_BYTES_PER_SECOND = 512 * 1024
READ_TIMEOUT_SECONDS = 15


def verify(path: Path, expected: str) -> None:
    with path.open("rb") as content:
        actual = file_digest(content, "sha256").hexdigest()
    if actual != expected:
        raise ValueError(f"字体资源 SHA-256 不匹配: {path.name} ({actual})")


def download(destination: Path, url: str, expected_size: int) -> None:
    scaled_budget = DOWNLOAD_SETUP_SECONDS + expected_size / MIN_DOWNLOAD_BYTES_PER_SECOND
    budget = min(MAX_DOWNLOAD_SECONDS, max(MIN_DOWNLOAD_SECONDS, scaled_budget))
    try:
        subprocess.run([executable, "-X", "utf8", __file__, str(destination), url, str(expected_size), str(budget)],
                       timeout=budget, check=True, capture_output=True,
                       env={**environ, "PYTHONIOENCODING": "utf-8"},
                       creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    except subprocess.TimeoutExpired as error:
        raise TimeoutError("字体下载超过整次尝试时限") from error
    except subprocess.CalledProcessError as error:
        diagnostics = (error.stderr or b"").decode("utf-8", errors="replace").strip().splitlines()
        raise OSError(diagnostics[-1] if diagnostics else "字体传输失败") from error


def transfer(destination: Path, url: str, expected_size: int, budget: float) -> None:
    deadline = monotonic() + budget
    request = Request(url, headers={"Accept-Encoding": "identity"})
    with urlopen(request, timeout=READ_TIMEOUT_SECONDS) as response, destination.open("wb") as output:
        announced_size = response.headers.get("Content-Length")
        if announced_size is not None and int(announced_size) != expected_size:
            raise ValueError("字体资源声明的长度与锁定值不符")
        remaining = expected_size
        while monotonic() < deadline:
            # read1 limits each pass to at most one buffered network read.
            chunk = response.read1(min(256 * 1024, remaining + 1))
            if monotonic() >= deadline:
                break
            if not chunk:
                if remaining:
                    raise ValueError("字体下载提前结束")
                return
            if len(chunk) > remaining:
                raise ValueError("字体下载超过锁定长度")
            output.write(chunk)
            remaining -= len(chunk)
        raise TimeoutError("字体下载超过整次尝试时限")


def cached_file(cache: Path, filename: str, url: str, digest: str, expected_size: int) -> Path:
    path = cache / filename
    offline = environ.get("OREKI_FONT_OFFLINE") == "1"
    if path.exists():
        try:
            verify(path, digest)
        except ValueError:
            if offline:
                raise
        else:
            return path
    if offline:
        raise FileNotFoundError(f"离线字体缓存缺少 {filename}: {cache}")
    cache.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=cache, suffix=".part", delete=False) as handle:
        temporary = Path(handle.name)
    try:
        for attempt in range(3):
            try:
                download(temporary, url, expected_size)
                verify(temporary, digest)
            except (OSError, ValueError) as error:
                if attempt == 2:
                    raise RuntimeError(f"无法获取已锁定的字体资源 {filename}: {error}") from error
                sleep(2 ** attempt)
            else:
                break
        for attempt in range(3):
            try:
                temporary.replace(path)
            except PermissionError as error:
                try:
                    verify(path, digest)
                except (OSError, ValueError):
                    if attempt == 2:
                        raise OSError(f"无法发布已验证的字体缓存 {filename}：{error}") from error
                    sleep(2 ** attempt)
                else:
                    return path
            else:
                verify(path, digest)
                return path
    finally:
        temporary.unlink(missing_ok=True)


def copy_verified(source: Path, destination: Path, digest: str) -> None:
    with source.open("rb") as content, destination.open("xb") as output:
        copyfileobj(content, output)
    verify(destination, digest)


def stage_fonts(site: Path, *, native: bool = False) -> None:
    cache = Path(environ.get("OREKI_FONT_CACHE", Path(gettempdir()) / "oreki-official-font-cache"))
    fonts = site / FONT_DIR
    fonts.mkdir()
    for filename, (url, digest, size) in OPEN_FILES.items():
        copy_verified(cached_file(cache, filename, url, digest, size), fonts / filename, digest)
    sheets = [OPEN_STYLESHEET]
    if native:
        from native_font_lock import MISANS_FONTS, MISANS_LICENSE, XIAOMI

        for archive, archive_digest, archive_size, member_name, output_name, output_digest in MISANS_FONTS:
            source = cached_file(cache, archive, XIAOMI + archive, archive_digest, archive_size)
            with ZipFile(source) as package:
                members = [item for item in package.infolist() if not item.is_dir()
                           and "__MACOSX" not in PurePosixPath(item.filename).parts
                           and PurePosixPath(item.filename).name == member_name]
                if len(members) != 1:
                    raise ValueError(f"字体压缩包成员不唯一或缺失: {archive}/{member_name}")
                output = fonts / output_name
                with package.open(members[0]) as original, output.open("xb") as extracted:
                    copyfileobj(original, extracted)
                verify(output, output_digest)
        url, digest, size = MISANS_LICENSE
        filename = "MiSans-License.pdf"
        copy_verified(cached_file(cache, filename, url, digest, size), fonts / filename, digest)
        native_css = Path(__file__).with_name(NATIVE_STYLESHEET.name)
        (site / NATIVE_STYLESHEET).write_bytes(native_css.read_bytes())
        sheets.append(NATIVE_STYLESHEET)

    index = site / "index.html"
    html = index.read_text(encoding="utf-8")
    if html.count(HTML_INSERTION_POINT) != 1:
        raise ValueError("字体样式挂载点缺失或重复")
    links = "".join(f'  <link rel="stylesheet" href="./{sheet.as_posix()}">\n' for sheet in sheets)
    index.write_text(html.replace(HTML_INSERTION_POINT, HTML_INSERTION_POINT + links),
                     encoding="utf-8", newline="\n")


if __name__ == "__main__":
    _, destination, url, size, budget = argv
    transfer(Path(destination), url, int(size), float(budget))
