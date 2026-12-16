"""Check the scene contract of a JSON file or an offline HTML presentation. No browser required."""
import argparse
from html.parser import HTMLParser
import json
from pathlib import Path

class StoryTag(HTMLParser):
    def __init__(self):
        super().__init__()
        self.recording = False
        self.items = []
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'script' and attrs.get('id') == 'story' and attrs.get('type') == 'application/json':
            self.recording = True
            self.items.append('')
    def handle_data(self, data):
        if self.recording:
            self.items[-1] += data
    def handle_endtag(self, tag):
        if tag == 'script':
            self.recording = False

def read_story(path):
    text = path.read_text(encoding='utf-8-sig')
    if path.suffix.lower() in {'.html', '.htm'}:
        extractor = StoryTag()
        extractor.feed(text)
        extractor.close()
        if len(extractor.items) != 1:
            raise ValueError('应包含唯一的 <script type="application/json" id="story">')
        text = extractor.items[0]
    return json.loads(text)

def validate(data):
    errors, ids = [], set()
    def strings(node, fields, name):
        if not isinstance(node, dict):
            errors.append(name+' 应为对象')
            return False
        for field in fields.split():
            if not isinstance(node.get(field),str) or not node[field].strip():
                errors.append(name+'.'+field+' 需要非空文本')
        return True
    if not strings(data,'title thesis','story'):
        return errors
    scenes = data.get('scenes')
    if not isinstance(scenes,list) or not scenes:
        return errors+['scenes 需要非空数组']
    for i, scene in enumerate(scenes,1):
        loc = '场 '+str(i)
        if not strings(scene,'id act title view claim source',loc):
            continue
        key = scene.get('id')
        if isinstance(key,str):
            if key in ids:
                errors.append(loc+' 重复 id '+key)
            ids.add(key)
        if 'retainLocal' in scene and type(scene['retainLocal']) is not bool:
            errors.append(loc+' retainLocal 需要布尔值')
        beats = scene.get('beats')
        if not isinstance(beats,list) or not beats:
            errors.append(loc+'.beats 需要非空数组')
            continue
        for j, beat in enumerate(beats,1):
            ref = loc+' 拍 '+str(j)
            if not strings(beat,'object motion action result notes',ref):
                continue
            if type(beat.get('ms')) is not int or beat['ms'] < 0:
                errors.append(ref+' ms 应为非负整数')
            if beat.get('motion') not in ('Static','Reveal','Aggregate','Transform','Focus','Compare','Scale'):
                errors.append(ref+' motion 不在约定的动作中')
            if beat.get('motion') == 'Static' and beat.get('ms') != 0:
                errors.append(ref+' 静态拍的 ms 应为 0')
    return errors

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('file',type=Path)
    args = parser.parse_args()
    try:
        data = read_story(args.file)
    except (OSError,ValueError) as error:
        parser.error(str(error))
    issues = validate(data)
    if issues:
        parser.error('\n'.join(issues))
    scenes = data['scenes']
    print(f"分镜结构通过 · {len(scenes)} 场 / {sum(len(s['beats']) for s in scenes)} 拍。仍需核实事实、视效与交互。")
if __name__ == '__main__':
    main()
