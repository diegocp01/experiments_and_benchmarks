from pathlib import Path
import re, json, datetime, csv
source=Path(__file__).with_name('code.js').read_text()
releases = json.loads(re.search(r'releases:(\[.*?\]),models:',source).group(1))
models = re.search(r'models:`([^`]+)`',source).group(1).split(',')
labs={name:json.loads(points) for name,points in re.findall(r'slug:`[^`]+`,name:`([^`]+)`,country:`[^`]+`,points:(\[\[.*?\]\])',source)}
print(len(releases),len(models),len(labs))
records=[]
for lab,pts in labs.items():
 if lab not in ['Anthropic','OpenAI','Google','SpaceXAI','Meta']: continue
 for rel,score,model in pts:
  date=datetime.datetime.fromtimestamp(releases[rel]/1000,datetime.timezone.utc).isoformat(timespec='milliseconds').replace('+00:00','Z')
  records.append(dict(at=date,lab=lab,score=score,model=models[model],index=rel))
records.sort(key=lambda x:x['at'])
print(len(records))
for name,lst in [('race-history',records),('race-months',[])]:
 if name=='race-months':
  for m in range(1,13):
   monthly={}
   for rec in records:
    if int(rec['at'][5:7])==m:monthly[rec['lab']]=rec
   for rec in sorted(monthly.values(),key=lambda x:-x['score']):
    lst.append(rec)
    print(rec['at'][:10],rec['lab'],rec['score'],rec['model'])
   print()
 with Path(__file__).with_name(name+'.csv').open('w',newline='') as f:
  w=csv.DictWriter(f,fieldnames=['at','lab','score','model','index'])
  w.writeheader()
  w.writerows(lst)
 Path(__file__).with_name(name+'.json').write_text(json.dumps(lst,indent=2)+'\n')
