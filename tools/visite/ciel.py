# Ciel de la visite et voile d'air : couleurs en luminance linéaire (même échelle que le rendu)
import numpy as np
SOL=np.array([-.281,.743,-.609]); SOL=SOL/np.linalg.norm(SOL)
def directions(la0,la1,w,h):   # équirectangulaire : colonne 0 = +z (sud), milieu = −z (nord), l'est (+x) à droite du milieu
    lo=(np.arange(w)+.5)/w*2*np.pi-np.pi; la=np.radians(la1-(np.arange(h)+.5)/h*(la1-la0)); lo,la=np.meshgrid(lo,la); return np.stack([np.sin(lo)*np.cos(la),np.sin(la),-np.cos(lo)*np.cos(la)],-1)
def ciel(D,voile=True):   # azur profond au zénith, blanchi à l'horizon et près du soleil (photo prise de la terrasse)
    y=np.clip(D[...,1],0,1); mu=np.clip(D@SOL,-1,1); zen=np.array([.050,.235,.92]); mid=np.array([.150,.440,1.14]); hor=np.array([.70,.90,1.08]); a=np.exp(-y*9.)[...,None]; b=np.exp(-y*2.4)[...,None]; c=zen*(1-b)+mid*b; c=c*(1-a*.86)+hor*a*.86
    if voile: g=np.arccos(mu); c=c+np.array([1.,.93,.80])*(.55*np.exp(-g/.10)+.16*np.exp(-g/.42))[...,None]
    return c
def disque(D):   # le soleil lui-même et l'éblouissement autour, comme sur une photo
    g=np.arccos(np.clip(D@SOL,-1,1)); k=np.clip((.011-g)/.003,0,1); return np.array([1.,.95,.85])*(30*k*k*(3-2*k)+5*np.exp(-g/.020)+.9*np.exp(-g/.060))[...,None]
def voile_air(c,d,D,L=5200.): k=np.exp(-np.asarray(d)/L)[...,None]; h=ciel(np.stack([D[...,0],np.full(D.shape[:2],.012),D[...,2]],-1)/1.,False)*np.array([.93,.96,1.0])*.86; return c*k+h*(1-k)
