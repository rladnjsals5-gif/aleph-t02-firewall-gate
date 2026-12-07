"""Render the original eight-bar tutorial march. Usage: python3 forge/tools/compose-tutorial.py [GM.sf2]."""
import ctypes as ct
import ctypes.util
from pathlib import Path
import subprocess
import sys

import numpy as np
from scipy import signal

RATE = 44100
BEAT = 60 / 80
BARS = 8
FRAMES = int(BARS * 4 * BEAT * RATE)
BANK = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("/usr/share/sounds/sf2/TimGM6mb.sf2")
DEST = Path(__file__).resolve().parents[1] / "assets"

# Bass, fifth, third, and the changing top note of each bar, in MIDI pitches.
HARMONY = [(38,45,53,57), (34,41,50,53), (31,38,46,53), (33,40,49,55),
           (41,48,53,57), (34,41,50,57), (31,38,46,53), (33,40,49,52)]
# Beat, pitch, and length of each note in the horn phrase.
CALL = [
    [(0,57,1.35),(1.5,62,.88),(2.5,65,1.38)],
    [(0,65,1.4),(1.6,62,.65),(2.5,60,1.35)],
    [(0,58,1.35),(1.5,62,.85),(2.5,67,1.38)],
    [(0,64,1.9),(2.25,61,1.55)],
    [(0,62,1.35),(1.5,65,.65),(2.38,69,1.5)],
    [(0,70,1.55),(1.8,69,.68),(2.75,65,1.1)],
    [(0,67,1.35),(1.5,65,.65),(2.38,62,1.5)],
    [(0,64,1.5),(1.75,62,.62),(2.5,61,1.36)],
]
# GM patch, pan, channel volume. Divide instruments into aligned sections for the game.
SECTIONS = [
    [(43,51,108), (42,41,111), (48,79,81), (47,66,92)],
    [(60,53,115), (57,73,82), (48,85,77)],
    [(48,37,107), (49,90,87), (60,71,93), (47,69,90)],
]


def write_score(section):
    events = []

    def note(channel, offset, pitch, length, velocity):
        start = round((bar * 4 + offset) * BEAT * RATE)
        stop = round((bar * 4 + offset + length) * BEAT * RATE)
        events.extend([(start, True, channel, pitch, velocity), (stop, False, channel, pitch, 0)])

    for bar, (bass, fifth, third, top) in enumerate(HARMONY):
        if section == 0:
            note(0, 0, bass, 3.67, 77 + (bar % 2) * 5)
            for tick, pitch, length, stress in [(0,bass+12,.63,87),(.76,fifth,.38,69),
                    (1.5,bass+12,.36,78),(2,fifth,.56,83),(2.76,third,.42,74),(3.49,fifth,.37,68)]:
                note(1, tick, pitch, length, stress)
            note(2, .06, third + 12, 2.80 if bar % 2 else 3.60, 66)
            note(2, .13, top + 12, 3.52, 55)
            note(3, 0, bass + 12, .91, 80 if bar in (0, 4) else 62)
            if bar in (1, 3, 6, 7):
                note(3, 2.77, fifth, .68, 65)
        elif section == 1:
            for offset, pitch, length in CALL[bar]:
                note(0, offset + .022, pitch, length, 82 if offset == 0 else 87)
            note(1, .04, fifth + 12, 2.54, 58)
            note(2, 2.08, third + 12, 1.73, 66)
        else:
            # The high strings answer the opening three-note call in the space between brass attacks.
            pitches = [third+24, top+24, fifth+24, third+24, top+24, third+24, fifth+24, top+24]
            for step, pitch in enumerate(pitches):
                note(0, step*.5+.035, pitch, .26 if step % 2 else .34, 64 if step % 2 else 76)
            note(1, .10, CALL[bar][0][1] + 12, 3.24, 70)
            note(2, .06, CALL[bar][0][1] - 12, 1.63, 85)
            for step in ([2,3.25,3.55,3.78] if bar in (3,7) else [2.5]):
                note(3,step,bass+12,.17,59+int(step*6))
    return sorted(events)


def render_section(section):
    lib = ct.CDLL(ct.util.find_library("fluidsynth") or "libfluidsynth.so.3")
    ptr, integer, double, string = ct.c_void_p, ct.c_int, ct.c_double, ct.c_char_p
    def function(name, result, *args):
        f = getattr(lib, name)
        f.restype, f.argtypes = result, args
        return f
    settings = function("new_fluid_settings",ptr)()
    function("fluid_settings_setnum",integer,ptr,string,double)(settings,b"synth.sample-rate",RATE)
    function("fluid_settings_setnum",integer,ptr,string,double)(settings,b"synth.gain",.68)
    synth = function("new_fluid_synth",ptr,ptr)(settings)
    load = function("fluid_synth_sfload",integer,ptr,string,integer)
    bank = load(synth, bytes(BANK), 1)
    if bank < 0:
        raise RuntimeError(f"Cannot load soundfont {BANK}")
    select = function("fluid_synth_program_select",integer,ptr,integer,integer,integer,integer)
    cc = function("fluid_synth_cc",integer,ptr,integer,integer,integer)
    on = function("fluid_synth_noteon",integer,ptr,integer,integer,integer)
    off = function("fluid_synth_noteoff",integer,ptr,integer,integer)
    write = function("fluid_synth_write_float",integer,ptr,integer,ptr,integer,integer,ptr,integer,integer)
    for channel, (patch, pan, level) in enumerate(SECTIONS[section]):
        select(synth,channel,bank,0,patch)
        for control, value in [(10,pan),(7,level),(91,41),(93,9)]:
            cc(synth,channel,control,value)
    # Render a warm-up cycle so the first beat already contains the room tail of the preceding bar.
    buffer = np.empty((2*FRAMES,2),np.float32)
    def advance(a,b):
        if b>a:
            address = buffer.ctypes.data + a*buffer.strides[0]
            write(synth,b-a,address,0,2,address,1,2)
    notes=write_score(section)
    cursor=0
    for turn in range(2):
        for frame, attack, channel, pitch, velocity in notes:
            at=turn*FRAMES+frame
            advance(cursor,at)
            if attack:
                on(synth,channel,pitch,velocity)
            else:
                off(synth,channel,pitch)
            cursor=at
    advance(cursor,2*FRAMES)
    function("delete_fluid_synth",None,ptr)(synth)
    function("delete_fluid_settings",None,ptr)(settings)
    return buffer[FRAMES:]


def hall_drums(finale):
    rng = np.random.default_rng(148 if finale else 29)
    drum=np.zeros(FRAMES)
    for bar in range(BARS):
        beats = ([1.5,3] if finale else [0])
        if bar in (3,7):
            beats += [3.45,3.70] if finale else [2.50]
        for beat in beats:
            t=np.arange(int(RATE*1.5))/RATE
            amplitude = (.13 if finale else .20) * (1 if beat == 0 else .72)
            fundamental = rng.uniform(45,52) if not finale else rng.uniform(63,76)
            phase=2*np.pi*(fundamental*t+1.9*(1-np.exp(-t/.059)))
            skin=(np.sin(phase)*np.exp(-t/.33)+.35*np.sin(phase*1.58)*np.exp(-t/.22)
                  +.18*np.sin(phase*2.21)*np.exp(-t/.13))
            tap=signal.sosfilt(signal.butter(2,[120,1900],fs=RATE,btype="bandpass",output="sos"),rng.normal(size=t.size))
            hit=amplitude*(skin+.68*tap*np.exp(-t/.043))*(1-np.exp(-t/.004))
            pos=round((bar*4+beat)*BEAT*RATE)
            idx=(pos+np.arange(t.size))%FRAMES
            drum[idx]+=hit
    return np.column_stack((drum+.19*np.roll(drum,round(RATE*.075)),drum+.23*np.roll(drum,round(RATE*.101))))


def main():
    strings, brass, high = (render_section(i) for i in range(3))
    base = strings + hall_drums(False)
    with_brass = base + brass * .83
    climax = with_brass + high * .69 + hall_drums(True)
    mixes=[base,with_brass,climax]
    scale = .84 / max(np.max(np.abs(mix)) for mix in mixes)
    edge = np.sin(np.linspace(0,np.pi/2,round(.007*RATE)))**2
    for title, mix in zip(("strings","brass","full"),mixes):
        mix=mix*scale
        mix[:len(edge)]*=edge[:,None]
        mix[-len(edge):]*=edge[::-1,None]
        command=["ffmpeg","-loglevel","error","-y","-f","f32le","-ar",str(RATE),"-ac","2","-i","pipe:0",
                 "-c:a","libmp3lame","-q:a","4","-map_metadata","-1",str(DEST/f"tutorial-{title}.mp3")]
        subprocess.run(command,input=mix.astype("<f4").tobytes(),check=True)
        print(title, f"peak {np.max(np.abs(mix)):.3f}, RMS {np.sqrt(np.mean(mix**2)):.3f}")


if __name__=="__main__":
    main()
