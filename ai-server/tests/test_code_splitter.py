import pytest

from app.source.code_splitter import CodeSplitter


def join(chunks):
    return "\n".join(chunk.content for chunk in chunks)


def body(lines, indent="    "):
    return "\n".join(f"{indent}value_{number} = {number}" for number in range(lines))


def test_조각을_이으면_원래_파일이_되고_줄_번호가_맞는다():
    text = f"import os\n\n\ndef first():\n{body(30)}\n\n\ndef second():\n{body(80)}\n"

    chunks = CodeSplitter(600).split("app.py", text)

    lines = text.removesuffix("\n").split("\n")
    assert len(chunks) > 3
    assert join(chunks) == "\n".join(lines)
    for chunk in chunks:
        assert chunk.content == "\n".join(lines[chunk.start_line - 1 : chunk.end_line])


def test_함수_가운데가_아니라_함수_사이에서_나눈다():
    functions = [f"def function_{number}():\n{body(12)}\n" for number in range(6)]

    chunks = CodeSplitter(600).split("app.py", "\n".join(functions))

    assert len(chunks) > 1
    assert all(chunk.content.startswith("def function_") for chunk in chunks)
    assert all(chunk.scope == "" for chunk in chunks)


def test_설명하는_주석과_데코레이터는_함수와_함께_둔다():
    text = (
        f"def first():\n{body(20)}\n\n"
        "# 둘째 함수를 설명한다.\n@decorator\ndef second():\n"
        f"{body(20)}\n"
    )

    first, second = CodeSplitter(500).split("app.py", text)

    assert "둘째" not in first.content
    assert second.content.startswith("# 둘째 함수를 설명한다.\n@decorator\ndef second")


@pytest.mark.parametrize(
    ("path", "text", "scope"),
    [
        (
            "a.py",
            "class Formatter:\n    def write(self):\n" + body(40, "        "),
            "Formatter.write",
        ),
        (
            "a.ts",
            "class Formatter {\n  write() {\n" + "    this.x = 1;\n" * 60 + "  }\n}",
            "Formatter.write",
        ),
        (
            "a.go",
            "package a\n\nfunc Write() {\n" + "\tx := 1\n" * 100 + "}",
            "Write",
        ),
        (
            "a.cpp",
            "int Formatter::write(int a) {\n" + "  a = a + 1;\n" * 80 + "}",
            "Formatter::write",
        ),
        (
            "a.rs",
            "impl Formatter {\n  fn write() {\n" + "    a();\n" * 100 + "  }\n}",
            "Formatter.write",
        ),
        (
            "a.java",
            "class Formatter {\n  void write() {\n" + "    a();\n" * 100 + "  }\n}",
            "Formatter.write",
        ),
        (
            "a.rb",
            "class Formatter\n  def write\n" + "    a = 1\n" * 100 + "  end\nend",
            "Formatter.write",
        ),
    ],
)
def test_긴_함수의_뒷부분에_감싼_클래스와_함수_이름을_적는다(path, text, scope):
    chunks = CodeSplitter(500).split(path, text)

    assert chunks[0].scope == ""
    assert chunks[1].scope == scope
    assert chunks[1].title == f"{path} {scope}"
    assert join(chunks) == text


def test_문법이_없는_언어는_들여쓰기가_얕은_곳에서_나눈다():
    rules = [f".box-{n} {{\n" + "  color: red;\n" * 10 + "}\n" for n in range(6)]

    chunks = CodeSplitter(400).split("style.css", "\n".join(rules))

    assert len(chunks) > 1
    assert all(chunk.content.startswith(".box-") for chunk in chunks)


def test_문법이_깨진_파일도_나눈다():
    text = "def broken(:\n" + body(60) + "\n)))\nclass {\n" + body(60)

    chunks = CodeSplitter(500).split("broken.py", text)

    assert join(chunks) == text


def test_한_줄이_너무_길면_앞부분만_둔다():
    chunks = CodeSplitter(500).split("data.js", "const data = '" + "가" * 5000 + "';\n")

    assert [(chunk.start_line, chunk.end_line) for chunk in chunks] == [(1, 1)]
    assert len(chunks[0].content) == 500


def test_빈_파일은_조각이_없다():
    assert CodeSplitter(500).split("empty.py", "") == []
    assert CodeSplitter(500).split("empty.py", "\n\n  \n") == []


def test_짧은_조각을_이웃에_붙여도_코드가_사라지지_않는다():
    text = "\n".join(
        f"def f{n}(a):\n    if a:\n{body(45, '        ')}" for n in range(5)
    )

    chunks = CodeSplitter(1000).split("app.py", text)

    assert join(chunks) == text
    assert all(len(chunk.content) >= 200 for chunk in chunks)


def test_수천_겹으로_감싼_파일도_나눈다():
    text = "[\n" * 3000 + "]\n" * 3000

    chunks = CodeSplitter(600).split("nested.js", text)

    assert join(chunks) == text.removesuffix("\n")
