# Étape 0 : prépare un dossier de travail à partir des images déjà en ligne (assets/visite/mat-*.webp), sans avoir à repartir des photos.
#   python tools/visite/atelier.py <dossier>
import os,sys,glob; from PIL import Image
W=sys.argv[1]; S=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','assets','visite'); os.makedirs(W+'/tex',exist_ok=True); n=0
for f in sorted(glob.glob(S+'/mat-*.webp')):
    d=W+'/tex/'+os.path.basename(f)[4:-5]+'.png'
    if not os.path.exists(d): Image.open(f).save(d); n+=1
print(n,'images copiées dans',W+'/tex')
