"""Pack a checked storyboard and a trusted, self-authored HTML stage in one file."""
import argparse
import json
from pathlib import Path
import re
import sys

sys.dont_write_bytecode = True
from check_story import read_story, validate

def pack(story, template, slots):
    issues = validate(story)
    if issues:
        raise ValueError('\n'.join(issues))
    for key in ('DATA','TIMELINE'):
        if template.count('__'+key+'__') != 1:
            raise ValueError('模板需要唯一的 __'+key+'__ 占位符')
    timeline = Path(__file__).resolve().parents[1]/'assets'/'timeline.js'
    parts = dict(DATA=json.dumps(story,ensure_ascii=False,indent=1,allow_nan=False).replace('<',r'\u003c'),
                 TIMELINE=timeline.read_text(encoding='utf-8-sig').strip())
    for key, path in slots.items():
        if not re.fullmatch(r'[A-Z][A-Z0-9_]*',key) or key in parts or '__'+key+'__' not in template:
            raise ValueError('不支持、保留或未使用的资源名称 '+key)
        parts[key] = path.read_text(encoding='utf-8-sig').strip()
    return re.sub(r'__([A-Z][A-Z0-9_]*?)__',lambda m:parts[m[1]],template)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('story',type=Path)
    parser.add_argument('template',type=Path)
    parser.add_argument('--asset',action='append',default=[],metavar='KEY=FILE')
    parser.add_argument('-o','--output',type=Path,required=True)
    args=parser.parse_args()
    try:
        slots={}
        for pair in args.asset:
            name,filename=pair.split('=',1)
            if name in slots:
                raise ValueError('重复资源 '+name)
            slots[name]=Path(filename)
        if args.output.resolve() in {p.resolve() for p in (args.story,args.template,*slots.values())}:
            raise ValueError('输出文件不能覆盖输入')
        html=pack(read_story(args.story),args.template.read_text(encoding='utf-8-sig'),slots)
        args.output.write_text(html,encoding='utf8')
    except (OSError,ValueError,KeyError) as exc:
        parser.error('检查输入、资源与模板占位符 '+str(exc))
    print(args.output)
if __name__ == '__main__':
    main()
