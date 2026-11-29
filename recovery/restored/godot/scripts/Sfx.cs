using System;
using System.Collections.Generic;
using Godot;

namespace Frontline;

/// <summary>
/// 소리: 효과음과 배경음악을 코드로 합성한다 (내려받은 파일 없음, 저작권 걱정 없음).
/// 효과음은 처음 쓸 때 한 번 만들어 두고, 배경음악은 평화(잔잔한 곡)와 전쟁(북이 들어간 행진곡) 두 곡을 만들어
/// 전쟁 여부에 따라 부드럽게 바꾼다. 음량은 "Music"/"Sfx" 버스로 나누고 user://settings.cfg에 저장한다.
/// 나중에 작곡된 음악이나 녹음된 효과음으로 바꾸려면 Clip()/MakeMusic()만 파일을 읽게 바꾸면 된다.
/// </summary>
public partial class Sfx : Node
{
    public static Sfx I;
    const int Rate = 22050;
    readonly Dictionary<string, AudioStreamWav> clips = new();
    readonly Dictionary<string, double> lastPlay = new();
    readonly List<AudioStreamPlayer> pool = new();
    AudioStreamPlayer peaceP, warP;
    float warMix;               // 0 평화 곡 ~ 1 전쟁 곡 (부드럽게 따라감)
    public bool AtWar;          // Main이 매 프레임 알려준다
    public static float MusicVol = .55f, SfxVol = .8f;

    public override void _Ready()
    {
        I = this; ProcessMode = ProcessModeEnum.Always;
        foreach (var bus in new[] { "Music", "Sfx" })
            if (AudioServer.GetBusIndex(bus) < 0) { AudioServer.AddBus(); int i = AudioServer.BusCount - 1; AudioServer.SetBusName(i, bus); AudioServer.SetBusSend(i, "Master"); }
        var cfg = new ConfigFile();
        if (cfg.Load("user://settings.cfg") == Error.Ok) { MusicVol = (float)cfg.GetValue("audio", "music", MusicVol).AsDouble(); SfxVol = (float)cfg.GetValue("audio", "sfx", SfxVol).AsDouble(); }
        ApplyVolumes();
        for (int i = 0; i < 10; i++) { var p = new AudioStreamPlayer { Bus = "Sfx" }; AddChild(p); pool.Add(p); }
        // 음악은 만드는 데 잠깐 걸리니 다음 프레임에
        Callable.From(StartMusic).CallDeferred();
    }

    public static void SetVolumes(float music, float sfx)
    {
        MusicVol = music; SfxVol = sfx; ApplyVolumes();
        var cfg = new ConfigFile(); cfg.Load("user://settings.cfg"); cfg.SetValue("audio", "music", music); cfg.SetValue("audio", "sfx", sfx); cfg.Save("user://settings.cfg");
    }
    static void ApplyVolumes()
    {
        void Set(string bus, float v) { int i = AudioServer.GetBusIndex(bus); if (i < 0) return; AudioServer.SetBusMute(i, v <= .001f); AudioServer.SetBusVolumeDb(i, Mathf.LinearToDb(Math.Max(.001f, v))); }
        Set("Music", MusicVol * .6f); Set("Sfx", SfxVol);
    }

    /// <summary>효과음 재생. 같은 소리는 gap초 안에 다시 울리지 않는다 (함포가 수십 번 겹치지 않게)</summary>
    public static void Play(string name, float gap = .09f, float vol = 1)
    {
        if (I == null || SfxVol <= .001f) return;
        double now = Time.GetTicksMsec() / 1000.0;
        if (I.lastPlay.TryGetValue(name, out var t) && now - t < gap) return;
        I.lastPlay[name] = now;
        var clip = I.Clip(name); if (clip == null) return;
        foreach (var p in I.pool) if (!p.Playing) { p.Stream = clip; p.VolumeDb = Mathf.LinearToDb(vol); p.Play(); return; }
    }

    /// <summary>개발용: 모든 효과음과 두 곡을 WAV 파일로 저장한다 (--sounds=폴더)</summary>
    public static void Dump(string dir)
    {
        foreach (var n in new[] { "click", "build", "done", "march", "alarm", "letter", "peace", "fanfare", "horn", "cannon", "revolt", "encircle", "loss" })
            I.Clip(n)?.SaveToWav($"{dir}/{n}.wav");
        var t = Time.GetTicksMsec(); MakeMusic(false).SaveToWav($"{dir}/music_peace.wav"); MakeMusic(true).SaveToWav($"{dir}/music_war.wav");
        GD.Print($"[sfx] dumped to {dir}, music built in {Time.GetTicksMsec() - t} ms");
    }

    public override void _Process(double delta)
    {
        if (peaceP == null) return;
        warMix += ((AtWar ? 1 : 0) - warMix) * (float)Math.Min(1, delta * .5);   // 약 2초에 걸쳐 바뀐다
        peaceP.VolumeDb = Mathf.LinearToDb(Math.Max(.0001f, 1 - warMix));
        warP.VolumeDb = Mathf.LinearToDb(Math.Max(.0001f, warMix));
    }

    // ================= 합성 도구 =================
    static float Note(float semisFromA4) => 440f * MathF.Pow(2, semisFromA4 / 12f);
    const float D4 = -7;        // A4 기준 D4의 반음 수

    /// <summary>파형 하나를 buf[start..]에 더한다. wave: 0 사인, 1 삼각, 2 부드러운 사각, 3 톱니(배음 몇 개), 4 금관(톱니+저역 통과)</summary>
    static void Tone(float[] buf, float t0, float dur, float freq, float gain, int wave, float atk = .01f, float rel = .2f, float bendTo = 0, float vib = 0)
    {
        int s0 = (int)(t0 * Rate), n = (int)((dur + rel) * Rate); double ph = 0; float lp = 0;
        for (int i = 0; i < n && s0 + i < buf.Length; i++)
        {
            float t = i / (float)Rate, f = bendTo > 0 ? freq + (bendTo - freq) * Math.Min(1, t / dur) : freq;
            if (vib > 0) f *= 1 + vib * MathF.Sin(t * 5.5f * Mathf.Tau);
            ph += f / Rate; float x = (float)(ph - Math.Floor(ph)), v;
            switch (wave)
            {
                case 0: v = MathF.Sin(x * Mathf.Tau); break;
                case 1: v = 4 * MathF.Abs(x - .5f) - 1; break;
                case 2: v = MathF.Tanh(MathF.Sin(x * Mathf.Tau) * 3) * .7f; break;
                case 3: v = 0; for (int h = 1; h <= 6; h++) v += MathF.Sin(x * Mathf.Tau * h) / h; v *= .55f; break;
                default: v = 2 * x - 1; lp += (v - lp) * Math.Min(1, f * 4 / Rate * (1 + 3 * Math.Max(0, 1 - t / .08f))); v = lp; break;
            }
            float env = t < atk ? t / atk : t < dur ? 1 : Math.Max(0, 1 - (t - dur) / rel);
            buf[s0 + i] += v * env * gain;
        }
    }
    /// <summary>잡음 덩어리 (북·포성): cutoff가 낮을수록 둔탁하다</summary>
    static void Noise(float[] buf, float t0, float dur, float gain, float cutoff, uint seed = 7)
    {
        int s0 = (int)(t0 * Rate), n = (int)(dur * Rate); float lp = 0; uint r = seed * 2654435761u + 1;
        float a = Math.Min(1, cutoff * Mathf.Tau / Rate);
        for (int i = 0; i < n && s0 + i < buf.Length; i++)
        {
            r ^= r << 13; r ^= r >> 17; r ^= r << 5; float w = (r / (float)uint.MaxValue) * 2 - 1;
            lp += (w - lp) * a; float t = i / (float)n, env = MathF.Pow(1 - t, 2.2f) * Math.Min(1, i / (Rate * .002f));
            buf[s0 + i] += lp * env * gain;
        }
    }
    /// <summary>북: 음높이가 떨어지는 사인 + 짧은 잡음</summary>
    static void Drum(float[] buf, float t0, float hi, float lo, float dur, float gain, float noise = .3f)
    {
        Tone(buf, t0, dur * .3f, hi, gain, 0, .002f, dur * .7f, lo);
        Noise(buf, t0, dur * .5f, gain * noise, 1800);
    }
    static AudioStreamWav ToWav(float[] buf, bool loop = false)
    {
        float peak = .001f; foreach (var v in buf) peak = Math.Max(peak, Math.Abs(v));
        float k = Math.Min(1, .9f / peak); var data = new byte[buf.Length * 2];
        for (int i = 0; i < buf.Length; i++) { short s = (short)Math.Clamp(buf[i] * k * 32767, -32768, 32767); data[2 * i] = (byte)(s & 255); data[2 * i + 1] = (byte)((s >> 8) & 255); }
        var w = new AudioStreamWav { Format = AudioStreamWav.FormatEnum.Format16Bits, MixRate = Rate, Stereo = false, Data = data };
        if (loop) { w.LoopMode = AudioStreamWav.LoopModeEnum.Forward; w.LoopBegin = 0; w.LoopEnd = buf.Length; }
        return w;
    }

    // ================= 효과음 =================
    AudioStreamWav Clip(string name)
    {
        if (clips.TryGetValue(name, out var c)) return c;
        float[] b;
        switch (name)
        {
            case "click": b = new float[(int)(.08f * Rate)]; Tone(b, 0, .012f, 1400, .5f, 0, .001f, .04f); Noise(b, 0, .015f, .15f, 6000); break;
            case "build":   // 망치 두 번
                b = new float[(int)(.45f * Rate)]; for (int k = 0; k < 2; k++) { Noise(b, k * .16f, .07f, .7f, 2500, (uint)k + 3); Tone(b, k * .16f, .02f, 320, .4f, 1, .001f, .08f, 260); } break;
            case "done":    // 종 두 음
                b = new float[(int)(1.1f * Rate)]; foreach (var (t, s) in new[] { (0f, 15f), (.14f, 22f) }) { float f = Note(s); Tone(b, t, .02f, f, .45f, 0, .002f, .8f); Tone(b, t, .02f, f * 2.76f, .12f, 0, .002f, .4f); } break;
            case "march":   // 진격: 북 세 번
                b = new float[(int)(.7f * Rate)]; for (int k = 0; k < 3; k++) Drum(b, k * .13f, 160, 70, .25f, k == 2 ? .9f : .6f); break;
            case "alarm":   // 공격받음: 낮은 금관 두 음이 내려간다
                b = new float[(int)(1.3f * Rate)]; Tone(b, 0, .35f, Note(-24 + 3), .5f, 4, .03f, .1f, 0, .01f); Tone(b, .42f, .45f, Note(-24), .55f, 4, .03f, .35f, 0, .01f); Drum(b, 0, 90, 50, .5f, .5f, .2f); break;
            case "letter":  // 제안 도착: 부드러운 두 음
                b = new float[(int)(.9f * Rate)]; Tone(b, 0, .1f, Note(12), .35f, 1, .01f, .4f); Tone(b, .13f, .15f, Note(19), .3f, 1, .01f, .5f); break;
            case "peace":   // 평화: 장화음이 천천히 부풀었다 사라진다
                b = new float[(int)(2.2f * Rate)]; foreach (var s in new[] { D4, D4 + 4, D4 + 7, D4 + 12 }) Tone(b, 0, 1.1f, Note(s), .22f, 3, .5f, .9f, 0, .004f); break;
            case "fanfare": // 승리
                b = new float[(int)(3f * Rate)];
                float[] arp = { 0, 4, 7, 12 }; for (int k = 0; k < 4; k++) Tone(b, k * .16f, .14f, Note(-9 + arp[k]), .45f, 4, .01f, .06f);
                foreach (var s in new[] { -9f, -5, -2, 3 }) Tone(b, .7f, 1.3f, Note(s), .3f, 4, .04f, .8f, 0, .006f);
                Drum(b, .7f, 110, 55, .6f, .8f, .4f); break;
            case "horn":    // 전함 진수: 뱃고동
                b = new float[(int)(1.4f * Rate)]; Tone(b, 0, .8f, 98, .6f, 4, .08f, .4f); Tone(b, 0, .8f, 147, .25f, 4, .08f, .4f); break;
            case "cannon":  // 함포
                b = new float[(int)(.6f * Rate)]; Noise(b, 0, .4f, .9f, 700, 11); Tone(b, 0, .1f, 90, .7f, 0, .002f, .3f, 38); break;
            case "revolt":  // 반란: 불협화음과 웅성거림
                b = new float[(int)(1.2f * Rate)]; foreach (var s in new[] { -19f, -18, -13 }) Tone(b, 0, .5f, Note(s), .25f, 4, .02f, .5f, 0, .02f); Noise(b, 0, 1f, .35f, 900, 5); break;
            case "encircle": // 포위 성공: 올라가는 세 음
                b = new float[(int)(1f * Rate)]; float[] up = { 7, 11, 14 }; for (int k = 0; k < 3; k++) Tone(b, k * .1f, .09f, Note(up[k]), .35f, 1, .005f, .3f); break;
            case "loss":    // 손실: 내려가는 단화음
                b = new float[(int)(1.6f * Rate)]; float[] dn = { -2, -5, -9 }; for (int k = 0; k < 3; k++) Tone(b, k * .22f, .2f, Note(dn[k] - 12), .4f, 4, .02f, .5f); break;
            default: return null;
        }
        return clips[name] = ToWav(b);
    }

    // ================= 배경음악 =================
    // 화음 진행 (D 단조): Dm Bb F C Dm Gm A Dm. 각 화음은 D4 기준 반음 (근음 포함)
    static readonly float[][] Chords = { new[] { 0f, 3, 7 }, new[] { -4f, 0, 3 }, new[] { 3f, 7, 10 }, new[] { -2f, 2, 5 }, new[] { 0f, 3, 7 }, new[] { -7f, -4, 0 }, new[] { -5f, -1, 2 }, new[] { 0f, 3, 7 } };
    // 평화 곡 선율: (D4 기준 반음, 박 수) 마디마다 4박
    static readonly (float n, float beats)[][] Melody =
    {
        new[] { (7f, 2f), (3f, 1f), (0f, 1f) }, new[] { (8f, 2f), (7f, 1f), (5f, 1f) }, new[] { (7f, 3f), (10f, 1f) }, new[] { (5f, 2f), (2f, 2f) },
        new[] { (3f, 1f), (7f, 1f), (12f, 2f) }, new[] { (10f, 2f), (8f, 1f), (7f, 1f) }, new[] { (2f, 1f), (1f, 1f), (2f, 1f), (7f, 1f) }, new[] { (0f, 4f) },
    };
    void StartMusic()
    {
        peaceP = new AudioStreamPlayer { Bus = "Music", Stream = MakeMusic(false), Autoplay = false }; AddChild(peaceP);
        warP = new AudioStreamPlayer { Bus = "Music", Stream = MakeMusic(true), VolumeDb = -80 }; AddChild(warP);
        peaceP.Play(); warP.Play();
    }
    /// <summary>8마디짜리 곡을 두 번 돌려(두 번째는 선율을 한 옥타브 위로) 이음매 없이 반복되는 한 곡을 만든다</summary>
    static AudioStreamWav MakeMusic(bool war)
    {
        float bpm = war ? 100 : 66, beat = 60 / bpm, bar = beat * 4; int bars = 16;
        var b = new float[(int)(bar * bars * Rate)];
        for (int m = 0; m < bars; m++)
        {
            var ch = Chords[m % 8]; float t0 = m * bar; bool second = m >= 8;
            // 현악 패드: 화음을 길게 (서서히 들어오고 서서히 빠진다)
            foreach (var s in ch) Tone(b, t0, bar * .92f, Note(D4 - 12 + s), war ? .07f : .09f, 3, bar * .3f, bar * .25f, 0, .003f);
            // 베이스: 근음
            float root = Note(D4 - 24 + ch[0] - (ch[0] > 5 ? 12 : 0));
            if (war) for (int e = 0; e < 8; e++) Tone(b, t0 + e * beat / 2, beat * .35f, root, e % 4 == 0 ? .26f : .17f, 4, .005f, .06f);   // 금관 저음 8분음표 반복
            else { Tone(b, t0, beat * 1.8f, root, .2f, 1, .02f, .3f); Tone(b, t0 + beat * 2, beat * 1.8f, root, .16f, 1, .02f, .3f); }
            // 선율
            float tt = t0;
            foreach (var (n, beats) in Melody[m % 8])
            {
                float f = Note(D4 + n + (second && !war ? 12 : 0) + (war ? -12 : 0));
                if (war) Tone(b, tt, beats * beat * .85f, f, .14f, 4, .02f, .1f, 0, .005f);
                else Tone(b, tt, beats * beat * .9f, f, .12f, 1, .04f, beat * .6f, 0, .006f);
                tt += beats * beat;
            }
            // 타악기: 평화 곡은 마디 첫 박 팀파니, 전쟁 곡은 행진 북
            if (war)
            {
                Drum(b, t0, 120, 55, .5f, .4f, .2f); Drum(b, t0 + 2 * beat, 120, 55, .5f, .3f, .2f);
                for (int e = 0; e < 8; e++) Noise(b, t0 + e * beat / 2 + (e % 2 == 1 ? beat * .12f : 0), .09f, e == 2 || e == 6 ? .32f : .14f, 4200, (uint)(m * 8 + e));
            }
            else if (m % 2 == 0) Drum(b, t0, 95, 60, 1.2f, .22f, .05f);
        }
        return ToWav(b, true);
    }
}
