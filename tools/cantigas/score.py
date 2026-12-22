# Text from the learner's one-finger adaptations. Times in eighths from the start of each line.
songs = {}


def create(key, title, meter, bpm, split, excerpts, source, lines, downbeat=0):
    start = 0
    rows = []
    for text, notes, timing, length, accents in lines:
        words = text.split("|")
        assert len(words) == len(notes) == len(timing), (
            text,
            len(words),
            len(notes),
            len(timing),
        )
        assert max(timing) < length and sorted(set(timing)) == timing
        rows.append(
            {
                "syllables": words,
                "ticks": [start + t for t in timing],
                "notes": notes,
                "end": start + length,
                "changes": accents,
            }
        )
        start += length
    entry = {
        "title": title,
        "meter": meter,
        "tempo": bpm,
        "split": rows[split]["ticks"][0],
        "end": start,
        "excerpts": excerpts,
        "source": source,
        "lines": rows,
    }
    if downbeat:
        entry["downbeat"] = downbeat
    songs[key] = entry


create(
    "borboletinha",
    "Borboletinha",
    2,
    [90, 120],
    4,
    [[0, 16], [0, 8], [8, 16], [0, 16]],
    "https://pt.wikipedia.org/wiki/Borboletinha",
    [
        ("Bor|bo|le|ti|nha", [60, 62, 60, 65, 65], [0, 1, 3, 5, 6], 8, "3F"),
        ("tá |na |co|zi|nha", [60, 62, 60, 64, 64], [0, 1, 3, 5, 6], 8, "3C"),
        ("Fa|zen|do |cho|co|la|te", [60, 62, 62, 60, 60, 64, 64], [0, 1, 2, 3, 4, 5, 6], 8, "5C"),
        ("pa|ra a |ma|dri|nha", [60, 62, 60, 65, 65], [0, 1, 3, 5, 6], 8, "3F"),
        ("Po|ti-|po|ti", [60, 62, 60, 65], [0, 1, 3, 5], 8, "3F"),
        ("per|na |de |pau", [60, 62, 60, 64], [0, 1, 3, 5], 8, "3C"),
        ("O|lho |de |vi|dro", [60, 62, 60, 64, 64], [0, 1, 3, 5, 6], 7, "3C"),
        ("e |na|riz |de |pi|ca-|pau", [60, 62, 62, 60, 60, 64, 65], [0, 1, 2, 3, 4, 5, 6], 8, "6F"),
        ("Pau-|pau", [60, 65], [0, 2], 6, "0F 1F"),
    ],
    downbeat=1,
)

create(
    "sapo",
    "Sapo Cururu",
    2,
    [76, 92],
    4,
    [[0, 16], [0, 8], [24, 32], [16, 32]],
    "https://helioziskind.com.br/index.php?leta=S&mpg=08.00.00&nfo=87",
    [
        ("Sa|po |cu|ru|ru", [48, 50, 48, 45, 53], [0, 1.5, 2, 3, 4], 8, "4F"),
        (
            "Na |bei|ra |do |ri|o",
            [48, 50, 48, 45, 53, 53],
            [0, 1.5, 2, 3, 4, 5.5],
            8,
            "4F",
        ),
        (
            "Quan|do o |sa|po |can|ta, |ô |ma|ni|nha",
            [57, 57, 57, 57, 55, 55, 52, 50, 50, 50],
            [0, 1, 2, 3, 4, 4.5, 5, 5.5, 6.5, 7.5],
            8,
            "0F 4C",
        ),
        (
            "É |por|que |tem |fri|o",
            [50, 50, 48, 46, 45, 45],
            [0, 1, 2, 3, 4, 5.5],
            8,
            "0C 4F",
        ),
        (
            "A |mu|lher |do |sa|po",
            [48, 50, 48, 45, 53, 53],
            [0, 1, 2, 3, 4, 5.5],
            8,
            "4F",
        ),
        (
            "De|ve es|tar |lá |den|tro",
            [48, 50, 48, 45, 53, 53],
            [0, 1, 2, 3, 4, 5.5],
            8,
            "4F",
        ),
        (
            "Fa|zen|do |ren|di|nha, |ô |ma|ni|nha",
            [57, 57, 57, 57, 55, 55, 52, 50, 50, 50],
            [0, 1, 2, 3, 4, 4.5, 5, 5.5, 6.5, 7.5],
            8,
            "0F 4C",
        ),
        (
            "Pa|ra o |ca|sa|men|to",
            [50, 50, 48, 46, 45, 45],
            [0, 1, 2, 3, 4, 5.5],
            8,
            "0C 4F",
        ),
    ],
)
create(
    "marcha",
    "Marcha Soldado",
    2,
    [92, 120],
    4,
    [[0, 15], [0, 7], [15, 23], [7, 23]],
    "https://repositorio.unesp.br/server/api/core/bitstreams/2a798ece-3116-4573-a7fb-654ca4fe7976/content#page=191",
    [
        ("Mar|cha |sol|da|do,", [60, 60, 57, 53, 53], [0, 2, 3, 4, 6], 7, "0F 3F"),
        (
            "ca|be|ça |de |pa|pel",
            [57, 60, 60, 60, 57, 55],
            [0, 1, 2, 3, 4, 5],
            8,
            "1F 5C",
        ),
        (
            "Quem |não |mar|char |di|rei|to,",
            [57, 58, 58, 58, 55, 60, 60],
            [0, 1, 2, 3, 4, 5, 7],
            8,
            "1C 5C",
        ),
        (
            "vai |pre|so |no |quar|tel",
            [62, 60, 58, 57, 55, 53],
            [0, 1, 2, 3, 4, 5],
            8,
            "1C 5F",
        ),
        (
            "O |quar|tel |pe|gou |fo|go,",
            [53, 57, 60, 60, 57, 53, 53],
            [0, 0.5, 1, 3, 4, 5, 7],
            8,
            "2F 5F",
        ),
        (
            "po|lí|cia |deu |si|nal",
            [57, 60, 60, 60, 57, 55],
            [0, 1, 2, 3, 4, 5],
            8,
            "1F 5C",
        ),
        (
            "A|co|de, |a|co|de, |a|co|de",
            [57, 58, 58, 57, 55, 60, 60, 62, 60],
            [0, 1, 2, 2.5, 3, 4, 4.5, 5, 6],
            7,
            "1C 7C",
        ),
        (
            "a |ban|dei|ra |na|cio|nal",
            [60, 60, 58, 57, 55, 55, 53],
            [0, 0.5, 1, 2, 3, 4, 6],
            10,
            "2C 6F",
        ),
    ],
)
create(
    "pombinha",
    "Pombinha Branca",
    3,
    [90, 112],
    8,
    [[0, 12], [0, 6], [12, 18], [0, 12]],
    "https://conservatoriouberlandia.com.br/ckfinder/userfiles/files/CAC%20-%20APOSTILA%20-%20MU%CC%81SICAS%20EXTRAS_compressed-1.pdf#page=55",
    [
        ("Pom|bi|nha |Bran|ca,", [57, 60, 57, 53, 53], [0, 1, 2, 3, 5], 6, "3F"),
        ("que es|tá |fa|zen|do?", [57, 60, 57, 55, 55], [0, 1, 2, 3, 5], 6, "3C"),
        ("La|van|do |rou|pa", [58, 60, 55, 60, 60], [0, 1, 2, 3, 5], 6, "3C"),
        ("pro |ca|sa|men|to", [62, 60, 55, 53, 53], [0, 1, 2, 3, 5], 6, "3F"),
        ("Vou |me |la|var,", [57, 60, 57, 53], [0, 1, 2, 3], 6, "3F"),
        ("vou |me |tro|car", [57, 58, 57, 55], [0, 1, 2, 3], 6, "3C"),
        ("Vou |na |ja|ne|la", [55, 57, 55, 60, 60], [0, 1, 2, 3, 5], 6, "3C"),
        ("pra |na|mo|rar", [62, 60, 57, 53], [0, 1, 2, 3], 6, "3F"),
        ("Pas|sou |um |mo|ço,", [57, 60, 57, 53, 53], [0, 1, 2, 3, 5], 6, "3F"),
        ("de |ter|no |bran|co", [57, 60, 57, 55, 55], [0, 1, 2, 3, 5], 6, "3C"),
        ("Cha|péu |de |la|do,", [58, 60, 55, 60, 60], [0, 1, 2, 3, 5], 6, "3C"),
        ("meu |na|mo|ra|do", [62, 60, 55, 53, 53], [0, 1, 2, 3, 5], 6, "3F"),
        ("Man|dei |en|trar,", [57, 60, 57, 53], [0, 1, 2, 3], 6, "3F"),
        ("man|dei |sen|tar", [57, 58, 57, 55], [0, 1, 2, 3], 6, "3C"),
        ("Cus|piu |no |chão…", [55, 57, 55, 60], [0, 1, 2, 3], 6, "3C"),
        (
            "Lim|pa |a|í |seu |por|ca|lhão",
            [60, 60, 60, 60, 62, 60, 58, 57],
            [0, 1, 2, 3, 5, 6, 7, 8],
            10,
            "0C",
        ),
        (
            "Te|nha |mais |e|du|ca|ção!",
            [60, 60, 60, 60, 62, 64, 65],
            [0, 1, 2, 3, 4, 5, 6],
            10,
            "0C 6F",
        ),
    ],
)
a = [53, 53, 57, 60, 57, 53, 55, 58]
b = [52, 52, 55, 58, 55, 52, 53, 57]
v = [0, 1, 3, 4, 5, 7, 8, 11]
w = [0, 1, 2, 3, 4, 5, 7, 8, 11]


def verse(texts):
    rows = []
    for i, text in enumerate(texts):
        count = len(text.split("|"))
        m = a if i % 2 == 0 else b
        timing = {
            7: [0, 1, 3, 4, 5, 8, 11],
            8: v,
            9: w,
            10: [0, 1, 2, 3, 4, 5, 6, 7, 8, 11],
        }[count]
        notes = {
            7: m[:5] + m[6:],
            8: m,
            9: m[:2] + [m[1]] + m[2:],
            10: m[:2] + [m[1]] + m[2:5] + [m[4]] + m[5:],
        }[count]
        rows.append(
            (
                text,
                notes,
                timing,
                16,
                "0F " + str(count - 2) + "C"
                if i % 2 == 0
                else "0C " + str(count - 2) + "F",
            )
        )
    return rows


chorus = [
    (
        "Sam|ba, |sam|ba, |sam|ba |ô |le|lê",
        [53, 57, 53, 57, 55, 58, 58, 58, 58],
        [0, 2, 4, 6, 8, 9, 10, 11, 12],
        16,
        "0F 4C",
    ),
    (
        "Sam|ba, |sam|ba, |sam|ba |ô |la|lá",
        [52, 55, 52, 55, 53, 57, 57, 57, 57],
        [0, 2, 4, 6, 8, 9, 10, 11, 12],
        16,
        "0C 4F",
    ),
]
chorus += [
    chorus[0],
    (
        "Pi|sa |na |bar|ra |da |sai|a, |ô |la|lá",
        [52, 52, 55, 58, 55, 52, 53, 53, 53, 53, 53],
        [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 12],
        16,
        "0C 6F",
    ),
]
create(
    "samba",
    "Samba Lelê",
    2,
    [72, 92],
    4,
    [[0, 8], [0, 8], [8, 16], [0, 16]],
    "https://sbb-musik.de/wp-content/uploads/2020/05/Samba-Lele-Fl-Ob.pdf",
    [
        (text, notes, [t / 2 for t in timing], length / 2, accents)
        for text, notes, timing, length, accents in (
            verse(
                [
                    "Sam|ba |Le|lê |tá |do|en|te",
                    "Tá |com |a |ca|be|ça |que|bra|da",
                    "Sam|ba |Le|lê |pre|ci|sa|va",
                    "É |de u|mas |bo|as |lam|ba|das",
                ]
            )
            + chorus
            + verse(
                [
                    "O|lhe |mo|re|na |bo|ni|ta",
                    "Co|mo |é |que |se |na|mo|ra",
                    "Põe |o |len|ci|nho |no |bol|so",
                    "Dei|xe |a |pon|ti|nha |de |fo|ra",
                ]
            )
            + chorus
            + verse(
                [
                    "O|lhe |mo|re|na |bo|ni|ta",
                    "Co|mo |é |que |se |co|zi|nha",
                    "Bo|ta |a |pa|ne|la |no |fo|go",
                    "E |vai |con|ver|sar |com |a |vi|zi|nha",
                ]
            )
            + chorus
        )
    ],
)
create(
    "sapo-pe",
    "O Sapo Não Lava o Pé",
    2,
    [78, 100],
    2,
    [[0, 16], [0, 8], [16, 23], [8, 16]],
    "https://pt.wikipedia.org/wiki/O_Sapo_N%C3%A3o_Lava_o_P%C3%A9",
    [
        ("O |sa|po |não |la|va o |pé", [48, 53, 53, 48, 50, 48, 45], [0, 1, 2, 3, 3.5, 4, 5], 8, "1F"),
        ("Não |la|va |por|que |não |quer", [48, 53, 53, 48, 50, 48, 46], [0, 1, 2, 3, 3.5, 4, 5], 8, "1F 6C"),
        ("E|le |mo|ra |lá |na |la|go|a", [48, 48, 52, 52, 48, 50, 48, 52, 52], [0, 0.5, 1, 2, 3, 3.5, 4, 5, 6], 7, "2C"),
        ("Não |la|va o |pé, |por|que |não |quer", [48, 50, 48, 52, 48, 50, 52, 53], [0, 0.5, 1, 2, 4, 4.5, 5, 6], 8, "3C 7F"),
        ("Mas |que |chu|lé!", [48, 45, 48, 53], [0, 0.5, 1, 2], 7, "3F"),
    ],
    downbeat=1,
)
