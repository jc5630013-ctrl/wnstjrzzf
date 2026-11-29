using System;
using System.Collections.Generic;
using Godot;

namespace Frontline;

/// <summary>
/// 픽셀아트 스프라이트. 웹 프로토타입과 같은 도안을 글자 격자로 적고, 처음 쓸 때 텍스처로 만든다.
/// 글자 하나 = 픽셀 하나, '.' = 투명.
/// </summary>
public static class Sprites
{
    static readonly Dictionary<char, Color> Pal = new()
    {
        ['k'] = new Color("#14181c"), ['w'] = new Color("#d9d2bf"), ['r'] = new Color("#b8463a"), ['g'] = new Color("#4e8a3e"),
        ['y'] = new Color("#e2c25a"), ['s'] = new Color("#8d949b"), ['b'] = new Color("#7a5533"), ['d'] = new Color("#5c6670"),
        ['f'] = new Color("#ffd166"), ['u'] = new Color("#3d6f9e"),
        ['h'] = new Color("#f4f1ea"), ['c'] = new Color("#7e2f26"), ['l'] = new Color("#b9c0c7"), ['m'] = new Color("#a3743f"),
        ['n'] = new Color("#2c3640"), ['t'] = new Color("#7fc0d8"), ['o'] = new Color("#f0a04b"),
    };
    // 픽셀을 더 촘촘하게 다시 그린 그림: 화면에서는 예전(약 10픽셀)과 비슷한 크기로 줄여 그린다
    static readonly HashSet<string> Hd = new() { "factory", "town", "fort", "outpost", "port", "admin", "warship", "ship", "merchant", "tank", "tankL", "base" };
    public static float K(string name, Texture2D t) => Hd.Contains(name) ? 10.5f / Math.Max(t.GetWidth(), t.GetHeight()) : 1;
    static readonly Dictionary<string, string[]> Rows = new()
    {
        ["factory"] = new[] { "...ss...........", "..s..s......ss..", "...ss......s..s.", "...kk.......ss..", "...kr.......kk..", "...kr.k...k.kr..", "...krkrk.krkkr..", "..kkkrrrkrrrkkk.", ".krrkkkkkkkkkrrk", ".kwwwwwwwwwwwwwk", ".kwttwkwttwkwttk", ".kwttwkwttwkwttk", ".kwwwwwwwwwwwwwk", ".kwddwwwwwwwddwk", ".kwddwwwwwwwddwk", ".kkkkkkkkkkkkkkk" },
        ["town"] = new[] { "................", "....k.......k...", "...krk.....kck..", "..krrrk...kccck.", ".krrrrrk.kcccccc", "krrrrrrrkccccccc", "kkkkkkkkkkkkkkkk", "kwwwwwwkwwwwwwwk", "kwotwowkwwotwwwk", "kwttwwwkwwttwwwk", "kwwwwwwkwwwwwwwk", "kwwbbwwkwbbwwwwk", "kwwbbwwkwbbwwwwk", "kkkkkkkkkkkkkkkk" },
        ["fort"] = new[] { "......r.........", "......rrr.......", "......rr........", "......k.........", "k.k.kkkkk.k.k.k.", "kkkkklllkkkkkkkk", "kllllllllllllllk", "kllddlllllllddlk", "kllllllllllllllk", "kddlllddddlllddk", "klllllkkkklllllk", "kllllkknnkkllllk", "kllllknnnnkllllk", "kkkkkkkkkkkkkkkk" },
        ["port"] = new[] { ".......y........", "......yyy.......", ".......y........", "....yyyyyyy.....", ".......y........", ".......y........", "..y....y....y...", "..yy...y...yy...", "...yy..y..yy....", "....yyyyyyy.....", "................", "bbbbbbbbbbbbbbbb", "mbmbmbmbmbmbmbmb", "b..b....b....b..", "uuuuuuuuuuuuuuuu" },
        ["admin"] = new[] { ".......r........", ".......rrr......", ".......rr.......", ".......k........", "......kkk.......", "....kkllllkk....", "..kklllllllllk..", "kkkkkkkkkkkkkkkk", "khhhhhhhhhhhhhhk", "kkkkkkkkkkkkkkkk", ".klkklkklkklkkl.", ".klkklkklkklkkl.", ".klkklkklkklkkl.", ".klkklkklkklkkl.", "kkkkkkkkkkkkkkkk", "kllllllllllllllk" },
        ["stab"] = new[] { "kkkkkkk", "kgggwgk", "kggwggk", "kgwgggk", ".kgggk.", "..kgk..", "...k..." },
        ["outpost"] = new[] { "....r.....", "....rr....", "....k.....", "..kkkkkk..", "..kllllk..", "..knttnk..", "..kkkkkk..", "...kddk...", "...kblk...", "...kddk...", "..kbkkbk..", ".kb.kk.bk.", "kb..kk..bk", "kkkkkkkkkk" },
        ["city"] = new[] { "...k.....", "..kwk..k.", ".kwwwkkwk", ".kwkwkwwk", "kkkkkkwwk", "kwwwkkwkk", "kwkwkwwwk", "kwwwkwkwk", "kkkkkkkkk" },
        ["capital"] = new[] { "....f....", "....ff...", "...kkk...", "..kwwwk..", ".kwkwkwk.", "kkkkkkkkk", "kwwkkkwwk", "kwwkfkwwk", "kkkkkkkkk" },
        ["cart"] = new[] { "bbbb", "kbbk" },
        ["coin"] = new[] { ".kkkkk.", "kyyyyyk", "kyfffyk", "kyfyyyk", "kyfffyk", "kyyyyyk", ".kkkkk." },
        ["train"] = new[] { ".ss....", ".kk....", "kfffffk", "kfkfkfk", ".k.k.k." },
        ["base"] = new[] { "......r.........", "......rrr.......", "......rr........", "......k.........", "...kkkkkkkkkk...", "..kddddddddddk..", ".kddddddddddddk.", "kkkkkkkkkkkkkkkk", "kggggggggggggggk", "kgkkggggggggkkgk", "kggggggkkggggggk", "kggggggkbkgggggk", "mmmmmmmkbkmmmmmm", "kkkkkkkkkkkkkkkk" },
        ["tank"] = new[] { "....kkkkk.......", "...kgggggk......", "..kgggggggkkkkkk", "..kgggggggk.....", "kkkkkkkkkkkkk...", "kgggggggggggggk.", "kggdgggggggdggk.", ".kkkkkkkkkkkkk..", "kdkdkdkdkdkdkdk.", ".kkkkkkkkkkkkk.." },
        ["ship"] = new[] { ".......h........", "......hh........", ".....hhh........", "....hhhh........", "...hhhhh........", ".......k........", "kkkkkkkkkkkkkk..", ".kuuuuuuuuuuuk..", "..kuuuuuuuuuk...", "...kkkkkkkkk...." },
        ["merchant"] = new[] { "......y.........", ".....yy...y.....", "....yyy..yy.....", "...yyyy.yyy.....", "......k...k.....", "kkkkkkkkkkkkkk..", ".kbbbbbbbbbbbk..", "..kmmmmmmmmmk...", "...kkkkkkkkk...." },
        ["warship"] = new[] { "........d...........", ".......kdk..........", "......kkdkk.........", "..k..kdddddk...k....", "..kk.kdtdtdk..kk....", "..kdkkkkkkkkkkdk....", "kkkkkkkkkkkkkkkkkkkk", ".kdddddddddddddddddk", "..knnnnnnnnnnnnnnnk.", "...kkkkkkkkkkkkkkk..", "....uu....uu....uu.." },
        // 비행기 (위에서 본 모습): 공군 탭과 연구 트리에 쓴다
        ["plane"] = new[] { ".......kk.......", "......kddk......", "......kddk......", ".kkkkkkddkkkkkk.", "kllllllddllllllk", ".kkkkkkddkkkkkk.", "......kddk......", "......kddk......", "....kkkddkkk....", "....kllddllk....", "....kkkkkkkk...." },
        // 연구 트리 아이콘
        ["rifle"] = new[] { "...........k..", "dddddddddddddk", "..bbbbbbkk....", ".bbb....k.....", "bbb..........." },
        ["helmet"] = new[] { "...kkkk...", "..kggggk..", ".kggggggk.", ".kggggggk.", "kkkkkkkkkk", "k........k" },
        ["gear"] = new[] { "..k.k.k..", ".kkkkkkk.", "kkdddddkk", ".kdd.ddk.", "kkd...dkk", ".kdd.ddk.", "kkdddddkk", ".kkkkkkk.", "..k.k.k.." },
        ["bolt"] = new[] { "....yy.", "...yy..", "..yy...", ".yyyyy.", "...yy..", "..yy...", ".yy....", "yy.....", "y......" },
        ["balloon"] = new[] { "..rrr..", ".rrwrr.", "rrrwrrr", "rrrwrrr", ".rrwrr.", "..rrr..", "..k.k..", "..k.k..", "..bbb..", "..bbb.." },
        ["horse"] = new[] { "........kk..", ".......kbbk.", "......kbbbbk", "kkkkkkkbbk..", "kbbbbbbbbk..", "kbbbbbbbbk..", ".kbkkkkbk...", ".kbk..kbk...", ".kk...kk...." },
        ["cannon"] = new[] { "...kkkkkkkkk", "..kdddddddk.", ".kbbkkkkkk..", "kbkbk.......", "kbbbk.......", ".kkk........" },
        // HUD 아이콘 (웹과 같은 도안)
        ["pin"] = new[] { "..kkk..", ".krrrk.", "krrwrrk", "krwwwrk", "krrwrrk", ".krrrk.", "..krk..", "...k..." },
        ["troop"] = new[] { "..kkk..", ".kdddk.", "kdddddk", ".kwwwk.", "..kwk..", ".kbbbk.", ".kbkbk." },
        ["skull"] = new[] { ".kkkkk.", "kwwwwwk", "kwkwkwk", "kwwwwwk", ".kwkwk.", "..kkk.." },
        ["crown"] = new[] { "y..y..y", "yy.y.yy", "yyyyyyy", "yfyfyfy", "yyyyyyy" },
        ["star"] = new[] { "...y...", "..yyy..", "yyyyyyy", ".yyyyy.", ".yy.yy.", "y.....y" },
        ["flagI"] = new[] { "krrrr..", "krrrrr.", "krrrr..", "k......", "k......", "k......" },
        ["land"] = new[] { "gggg.uu", "ggggguu", ".ggggg.", "uugggg.", "uu.ggg.", "...gg.." },
        ["clock"] = new[] { ".kkkkk.", "kwwkwwk", "kwwkwwk", "kwwkkwk", "kwwwwwk", ".kkkkk." },
        ["hand"] = new[] { ".k.k.k.", "kwkwkwk", "kwwwwwk", "kwwwwwk", ".kwwwk.", "..kkk.." },
        ["wrench"] = new[] { "kk...kk", "kdk.kdk", ".kdddk.", "..kdk..", ".kdk...", "kdk....", "kk....." },
        // 기관차(굴뚝·운전실·빨간 몸통·바퀴)와 화물칸. 왼쪽을 볼 때는 좌우를 뒤집는다
        ["locoR"] = new[] { ".ss.......", ".kk..kkkk.", "kkkkkkkffk", "krrrrrkkkk", "kkkkkkkkkk", ".kd.kd.kd." },
        ["wagonR"] = new[] { "kkkkkkkk", "kbbbbbbk", "kbbbbbbk", "kkkkkkkk", ".kd..kd." },
    };
    static readonly Dictionary<string, ImageTexture> cache = new();

    public static Texture2D Get(string name)
    {
        if (cache.TryGetValue(name, out var t)) return t;
        string[] rows;
        if (name == "locoL") rows = Mirror(Rows["locoR"]);
        else if (name == "wagonL") rows = Mirror(Rows["wagonR"]);
        else if (name == "tankL") rows = Mirror(Rows["tank"]);
        else rows = Rows[name];
        var img = Image.CreateEmpty(rows[0].Length, rows.Length, false, Image.Format.Rgba8);
        for (int y = 0; y < rows.Length; y++)
            for (int x = 0; x < rows[y].Length; x++)
                if (rows[y][x] != '.') img.SetPixel(x, y, Pal[rows[y][x]]);
        var tex = ImageTexture.CreateFromImage(img);
        tex.SetMeta("k", Hd.Contains(name) ? 10.5f / Math.Max(img.GetWidth(), img.GetHeight()) : 1f);
        cache[name] = tex; return tex;
    }
    public static Texture2D For(BType t) => Get(World.BKey(t));
    /// <summary>버튼 아이콘용: 픽셀을 정수배로 키운 텍스처(가장자리가 흐려지지 않는다).</summary>
    public static Texture2D Big(string name, int scale)
    {
        string key = name + "@" + scale;
        if (cache.TryGetValue(key, out var t)) return t;
        var src = Get(name); if (Hd.Contains(name)) scale = Math.Max(1, (int)Math.Round(scale * K(name, src)));   // 촘촘한 그림은 배율을 줄여 같은 크기로
        var img = src.GetImage(); img.Resize(img.GetWidth() * scale, img.GetHeight() * scale, Image.Interpolation.Nearest);
        var tex = ImageTexture.CreateFromImage(img); cache[key] = tex; return tex;
    }
    static string[] Mirror(string[] r)
    {
        var o = new string[r.Length];
        for (int i = 0; i < r.Length; i++) { var c = r[i].ToCharArray(); System.Array.Reverse(c); o[i] = new string(c); }
        return o;
    }
}
