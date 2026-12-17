from PIL import Image,ImageDraw
import json
root='review/work/board/'
frames=json.load(open(root+'cues.json'))
for j in range(0,len(frames),15):
 batch=frames[j:j+15]
 board=Image.new('RGB',(1500,((len(batch)+2)//3)*302))
 draw=ImageDraw.Draw(board)
 for index,(key,t,title) in enumerate(batch):
  im=Image.open(root+key+'.jpg').resize((500,281),Image.Resampling.LANCZOS)
  x=index%3*500
  y=index//3*302
  board.paste(im,(x,y))
  draw.text((x+8,y+282),f'{key}  {t:.2f}   {title}',fill=(240,220,183))
 board.save('review/work/story'+str(j//15)+'.png')
