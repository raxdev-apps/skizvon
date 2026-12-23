// Erozija po zakonu moci toka (implicitno, Braun-Willett): vhod/izhod float32 mreze
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
int main(int c,char**v){int n=atoi(v[1]),it=atoi(v[2]);float cell=atof(v[3]);int N=n*n;float*h=malloc(4*N),*U=malloc(4*N),*A=malloc(4*N),*L=malloc(4*N);unsigned char*F=malloc(N);int*r=malloc(4*N),*st=malloc(4*N),*cnt=malloc(4*(N+1)),*don=malloc(4*N),*stk=malloc(4*N);
FILE*f=fopen(v[4],"rb");if(fread(h,4,N,f)!=N||fread(U,4,N,f)!=N||fread(F,1,N,f)!=N)return 1;fclose(f);
int D[8]={-1,1,-n,n,-n-1,-n+1,n-1,n+1};float W[8]={1,1,1,1,1.41421f,1.41421f,1.41421f,1.41421f};unsigned char*vis=malloc(N);float*w=malloc(4*N);int*H=malloc(4*N);float K=atof(v[6]),dt=1;
for(int t=0;t<it;t++){
 /* poplavljanje kotanj s prioritetno vrsto: vsaka tocka dobi odtok */
 int hn=0;memset(vis,0,N);
#define PUSH(I) {int q=hn++;while(q&&w[H[(q-1)/2]]>w[I]){H[q]=H[(q-1)/2];q=(q-1)/2;}H[q]=I;}
 for(int i=0;i<N;i++){w[i]=h[i];r[i]=i;L[i]=1;int x=i%n,y=i/n;if(F[i]||!x||!y||x==n-1||y==n-1){vis[i]=1;PUSH(i)}}
 while(hn){int i=H[0],l=H[--hn],q=0;while(2*q+1<hn){int k=2*q+1;if(k+1<hn&&w[H[k+1]]<w[H[k]])k++;if(w[H[k]]>=w[l])break;H[q]=H[k];q=k;}H[q]=l;
  int x=i%n,y=i/n;for(int k=0;k<8;k++){int j=i+D[k];if(j<0||j>=N||abs(j%n-x)>1||vis[j])continue;vis[j]=1;r[j]=i;L[j]=W[k];if(w[j]<w[i]+.01f)w[j]=w[i]+.01f;PUSH(j)}}
 for(int i=0;i<N;i++){int x=i%n,y=i/n;if(F[i]||!x||!y||x==n-1||y==n-1)continue;h[i]=w[i];float b=(w[i]-w[r[i]])/L[i];for(int k=0;k<8;k++){int j=i+D[k];float g=(w[i]-w[j])/W[k]*(.72f+.56f*(((i*2654435761u+k*40503u*(unsigned)(t/24+1))>>16)&255)/255.f);if(g>b){b=g;r[i]=j;L[i]=W[k];}}}
 memset(cnt,0,4*(N+1));for(int i=0;i<N;i++)if(r[i]!=i)cnt[r[i]+1]++;for(int i=0;i<N;i++)cnt[i+1]+=cnt[i];int*p=malloc(4*N);memcpy(p,cnt,4*N);for(int i=0;i<N;i++)if(r[i]!=i)don[p[r[i]]++]=i;free(p);
 int m=0;for(int i=0;i<N;i++)if(r[i]==i){int s=0;stk[s++]=i;while(s){int q=stk[--s];st[m++]=q;for(int k=cnt[q];k<cnt[q+1];k++)stk[s++]=don[k];}}
 for(int i=0;i<N;i++)A[i]=cell*cell;for(int k=m-1;k>=0;k--)if(r[st[k]]!=st[k])A[r[st[k]]]+=A[st[k]];
 for(int k=0;k<m;k++){int i=st[k];int x=i%n,y=i/n;if(F[i]||!x||!y||x==n-1||y==n-1)continue;h[i]+=U[i]*dt;if(r[i]!=i){float g=K*dt*(.55f+.9f*(((unsigned)i*2246822519u>>18)&255)/255.f)*sqrtf(A[i])/(L[i]*cell);h[i]=(h[i]+g*h[r[i]])/(1+g);float mx=h[r[i]]+L[i]*cell*1.25f;if(h[i]>mx)h[i]=mx;}}
 for(int y=1;y<n-1;y++)for(int x=1;x<n-1;x++){int i=y*n+x;if(F[i])continue;w[i]=h[i]+.055f*(h[i-1]+h[i+1]+h[i-n]+h[i+n]-4*h[i]);}
 for(int y=1;y<n-1;y++)for(int x=1;x<n-1;x++){int i=y*n+x;if(!F[i])h[i]=w[i];}
}
f=fopen(v[5],"wb");fwrite(h,4,N,f);fclose(f);return 0;}
