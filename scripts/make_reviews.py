"""Render review quotes as branded cards (assets/reviews/N.svg). Texts are from her Instagram highlight."""
from html import escape
from PIL import ImageFont

REVIEWS = [
    ("Заказала конфеты, это коллекция «Сырная симфония». Начиная от упаковки и заканчивая вкусом — это просто отвал всего", "«Сырная симфония»"),
    ("Дарья, ну это просто пушка-бомба-петарда! Коллеги просто в восторге, как вкусно и как много шоколада и ягод! Фото сделала только я, остальные просто забыли обо всём на свете, откусив первый кусочек", ""),
    ("Сырная коллекция невероятна, очень вкусно, неожиданное сочетание вкусов. Точно буду ещё заказывать. Упаковка достойная. И правда наслаждение вкусом и эстетикой", "«Сырная симфония»"),
    ("Конфеты очень вкусные, чувствуется, что шоколад очень качественный! Как давно я хотела их попробовать. За стильную упаковку отдельный респект!", "Москва"),
    ("Трюфели все прекрасны! Очень вкусные, мне все понравились, сыр — это прям моё", "«Сырное волшебство»"),
    ("Попробовали батончики — это просто невероятно, очень вкусный сам шоколад, а начинки — просто нет слов!", "Батончики"),
    ("Мусс из чёрной смородины нежнейший, очень вкусный и качественный шоколад, узоры на конфетках смотрятся эстетически красиво! Честно — я в восторге", ""),
]
W, H, PAD = 390, 650, 40
font = ImageFont.truetype("/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf", 22)

def wrap(text, size):
    f = font.font_variant(size=size)
    lines, cur = [], ""
    for w in text.split():
        t = (cur + " " + w).strip()
        if f.getlength(t) * 1.06 > W - 2 * PAD and cur:
            lines.append(cur); cur = w
        else:
            cur = t
    return lines + [cur]

for n, (text, tag) in enumerate(REVIEWS, 1):
    size = 24
    while True:
        lines = wrap(text, size)
        if len(lines) * size * 1.4 <= 380 or size <= 17:
            break
        size -= 1
    lh = size * 1.4
    top = 175 + (380 - len(lines) * lh) / 2
    tspans = "".join(f'<tspan x="{PAD}" y="{top + i * lh:.0f}">{escape(l)}</tspan>' for i, l in enumerate(lines))
    stars = "".join(f'<path transform="translate({PAD + 10 + k * 26} 150) scale(.9)" d="M0-12l3.5 7.6 8.3.9-6.2 5.6 1.8 8.1L0 6.1l-7.2 4.1 1.8-8.1-6.2-5.6 8.3-.9z" fill="#b8667a"/>' for k in range(5))
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">
<rect width="{W}" height="{H}" fill="#fbf2f0"/>
<text x="{PAD - 4}" y="118" font-family="Georgia, 'Times New Roman', serif" font-size="120" fill="#604340">“</text>
{stars}
<text font-family="Georgia, 'Times New Roman', serif" font-size="{size}" font-weight="700" fill="#2b1819">{tspans}</text>
<line x1="{PAD}" y1="588" x2="{W - PAD}" y2="588" stroke="#604340" stroke-opacity=".2"/>
<text x="{PAD}" y="618" font-family="sans-serif" font-size="15" font-weight="700" fill="#4c3533">Отзыв из Instagram · @dashuly_choco_hug</text>
</svg>'''
    open(f"assets/reviews/{n}.svg", "w").write(svg)
print(len(REVIEWS), "cards")
