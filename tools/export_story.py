# 원래 파이썬 게임(anatomy_of_love.py)에서 대본·설정 데이터를 꺼내 웹용 data/story.js로 저장한다
import json, sys, os
src_path = sys.argv[1]
out_path = sys.argv[2]
src = open(src_path, encoding='utf-8').read()
src = src[:src.index('# ===== 게임 시작 =====')]
g = {}
exec(compile(src, src_path, 'exec'), g)

def img(p):
    # images/heart/portrait.gif -> img/heart/portrait.webp
    if not isinstance(p, str) or not p:
        return p
    return p.replace('images/', 'img/').replace('.gif', '.webp')

def fix(x):
    if isinstance(x, dict):
        return {k: (img(v) if ('image' in k and isinstance(v, str)) else
                    [img(i) for i in v] if (k == 'images' and isinstance(v, list)) else fix(v))
                for k, v in x.items()}
    if isinstance(x, list):
        return [fix(i) for i in x]
    return x

data = {
    'characters': fix(g['CHARACTERS']),
    'prologue': fix(g['PROLOGUE']),
    'mechanisms': g['MECHANISMS'],
    'typingSets': g['TYPING_SETS'],
    'episodes': fix(g['EPISODES']),
    'endings': fix(g['ENDINGS']),
    'titleImage': img(g['TITLE_IMAGE']),
    'albumImage': img(g['ALBUM_IMAGE']),
    'rules': {
        'startLove': g['START_LOVE'], 'maxLove': g['MAX_LOVE'], 'score': g['SCORE_RULES'],
        'stages': [[g['STAGE_LOVER'], '연인'], [g['STAGE_SOME'], '썸'], [g['STAGE_FRIEND'], '친구'],
                   [g['STAGE_ACQUAINTANCE'], '지인'], [0, '첫 만남']],
        'trueEnd': g['TRUE_END_LOVE'], 'normalEnd': g['NORMAL_END_LOVE'],
    },
    'contentStatus': g['CONTENT_STATUS'],
}
txt = json.dumps(data, ensure_ascii=False, indent=1)
open(out_path, 'w', encoding='utf-8').write('// 자동 생성: tools/export_story.py\nwindow.STORY = ' + txt + ';\n')
print('ok', len(txt), 'chars', len(data['episodes']), 'episodes')
