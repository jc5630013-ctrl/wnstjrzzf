import re
d=open('index.html',encoding='utf-8').read()
for f in ['art.js','gen.js','cases.js']:
    d=d.replace(f'<script src="{f}"></script>','<script>\n'+open(f,encoding='utf-8').read()+'\n</script>')
open('gaslamp-detective-standalone.html','w',encoding='utf-8').write(d)
print(len(d))
