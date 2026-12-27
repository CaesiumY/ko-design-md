# 브라우저가 칠한 8비트 색(check-toss-on-fill.cjs 의 출력)으로 WCAG 명암비를 계산한다
def lum(c):
    f = [(v / 255) / 12.92 if v / 255 <= 0.04045 else ((v / 255 + 0.055) / 1.055) ** 2.4 for v in c]
    return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]
def ratio(a, b):
    a, b = sorted((lum(a), lum(b)))
    return (b + 0.05) / (a + 0.05)
W, K = (255, 255, 255), (2, 6, 12)
for name, dark, light in (("blue-500", (50, 133, 250), (48, 130, 246)), ("red-500", (240, 66, 81), (240, 68, 82)), ("green-500", (38, 158, 93), (0, 119, 56))):
    print(f"{name}: dark {ratio(dark, K):.2f} -> {ratio(dark, W):.2f}, light {ratio(light, W):.2f}")
