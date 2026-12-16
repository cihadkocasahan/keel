---
name: python-core
description: "Python kodu yazar ve inceler: tip ipuçları, sanal ortam ve bağımlılık düzeni, pytest ile test, ruff/mypy kapısı. Python modülü, betiği veya paketi yazılırken, incelenirken ya da refactor edilirken kullanılır."
metadata:
  version: 0.1.0
  updated: 2026-12-12
  based_on: "(kök skill)"
---

# Python Core — tipli, test edilmiş Python

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Yeni Python modülü, CLI betiği veya paket yazılırken
- Python PR'ı incelenirken ya da eski kod refactor edilirken
- `pytest`, `ruff` veya `mypy` hatası çözülürken
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- `pyproject.toml` (yoksa `requirements.txt`) ve hedef Python sürümü
- Projenin araçları: paket yöneticisi (uv, poetry, pip), test (pytest), lint (ruff), tip (mypy/pyright)
- Değişecek modül ve onu çağıranlar
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
1. Ortamı projenin aracıyla kur (`uv sync` / `poetry install` / `python -m venv .venv` + `pip install -e .`); sistem Python'una paket kurma.
2. Public fonksiyon ve sınıflara tip ipucu yaz; veri taşıyıcı için `dataclass` ya da projede varsa `pydantic` kullan.
3. Hata yolunu açık yaz: dar `except` (ör. `except FileNotFoundError`), anlamlı istisna tipi, `raise ... from e` ile neden zinciri.
4. Dosya, ağ ve kilit kaynaklarını `with` ile aç; yolları `pathlib.Path` ile kur.
5. Davranışı `pytest` ile test et: saf mantık için birim, dış kaynak için fixture veya `tmp_path`; ağ çağrısını taklit et.
6. Kapıları çalıştır: `ruff check .`, `ruff format --check .` (ya da projenin formatlayıcısı), varsa `mypy .`, sonra `pytest -q`.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Değişen `.py` dosyaları ve testleri
- Temiz lint, tip ve test çıktısı
- Yeni bağımlılık varsa `pyproject.toml` ve kilit dosyası güncel
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Çıplak `except:` veya sessizce yutulan hata yok
- [ ] Değiştirilebilir varsayılan argüman (`def f(x=[])`) yok
- [ ] Public API tipli; `Any` gerekçeli
- [ ] Sır ve yol sabit kodlanmamış (ortam değişkeni veya ayar)
- [ ] `pytest`, `ruff` (ve varsa `mypy`) yeşil
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- `print` ile hata ayıklama satırlarını kodda bırakmak; `logging` kullan
- `import *` ve döngüsel import
- Kullanıcı girdisini `eval`, `exec`, `shell=True` veya SQL metnine eklemek
- Sürümü sabitlenmemiş bağımlılığı üretime almak
<!-- @end -->
