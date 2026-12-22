package app.kadr.reader;
import android.app.Activity;
import android.os.Bundle;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import android.graphics.*;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import java.io.*;
public class Reader extends Activity{
 private static final java.util.concurrent.ExecutorService queue=java.util.concurrent.Executors.newSingleThreadExecutor();
 WebView reader,site; LinearLayout bar;
 ValueCallback<Uri[]> files;
 String origin="https://appassets.androidplatform.net/";
 boolean allowed(Uri u){
  String h=u.getHost();
  return "https".equals(u.getScheme()) && h!=null && (h.equals("com-x.life")||h.endsWith(".com-x.life"));
 }
 class KadrBridge {
  @JavascriptInterface public void localRequest(int id,String op,String body){
   queue.execute(()->{
    java.net.HttpURLConnection c=null;
    String result="null";
    try{
     boolean tags="tags".equals(op);
     if(!tags){
      if(!"chat".equals(op)||body.length()>200000)throw new IOException();
      org.json.JSONObject req=new org.json.JSONObject(body);
      String model=req.getString("model");
      if(!model.equals("qwen3:4b")&&!model.equals("qwen3:8b"))throw new IOException();
     }
     c=(java.net.HttpURLConnection)new java.net.URL("http://127.0.0.1:11434/api/"+op).openConnection(java.net.Proxy.NO_PROXY);
     c.setInstanceFollowRedirects(false);
     c.setConnectTimeout(4000);c.setReadTimeout(tags?5000:600000);
     if(!tags){
      c.setDoOutput(true);c.setRequestProperty("Content-Type","application/json");
      try(OutputStream out=c.getOutputStream()){out.write(body.getBytes("UTF-8"));}
     }
     int status=c.getResponseCode();
     try(InputStream in=status>=400?c.getErrorStream():c.getInputStream()){
      ByteArrayOutputStream buf=new ByteArrayOutputStream();
      byte[] chunk=new byte[8192];int n;
      while((n=in.read(chunk))!=-1){
       if(buf.size()+n>524288)throw new IOException();
       buf.write(chunk,0,n);
      }
      result=org.json.JSONObject.quote(buf.toString("UTF-8"));
     }
    }catch(Exception ignored){}finally{if(c!=null)c.disconnect();}
    final String js="window.localReply("+id+","+result+")";
    runOnUiThread(()->{if(!isDestroyed()&&!isFinishing())reader.evaluateJavascript(js,null);});
   });
  }
  private String key="";
  private int remaining=0;
  @JavascriptInterface public synchronized boolean configure(String value,int limit){
   if(limit<0||limit>100)return false;
   key=value;remaining=limit;return true;
  }
  @JavascriptInterface public void turn(int step){
   if(step!=1&&step!=-1)return;
   runOnUiThread(()->turnSite(step));
  }
  @JavascriptInterface public void translate(int id,String body){
   final String auth;
   synchronized(this){
    if(key.isEmpty()||remaining<=0){answer(id,409,"");return;}
    auth=key;remaining--;
   }
   new Thread(()->{
    javax.net.ssl.HttpsURLConnection conn=null;
    try{
     org.json.JSONObject data=new org.json.JSONObject(body);
     if(!data.getString("model").matches("gpt-(6[.]3-astra|6[.]1-terra|5[.]4-mini)")){answer(id,409,"");return;}
     data.put("store",false).put("max_output_tokens",6000);
     conn=(javax.net.ssl.HttpsURLConnection)new java.net.URL("https://api.openai.com/v1/responses").openConnection();
     conn.setUseCaches(false);conn.setInstanceFollowRedirects(false);conn.setRequestMethod("POST");
     conn.setConnectTimeout(15000);conn.setReadTimeout(120000);conn.setDoOutput(true);
     conn.setRequestProperty("Content-Type","application/json");
     conn.setRequestProperty("Authorization","Bearer "+auth);
     try(OutputStream out=conn.getOutputStream()){out.write(data.toString().getBytes("UTF-8"));}
     int status=conn.getResponseCode();
     if(status!=200){answer(id,status,"");return;}
     StringBuilder result=new StringBuilder();
     try(BufferedReader input=new BufferedReader(new InputStreamReader(conn.getInputStream(),"UTF-8"))){
      String line;while((line=input.readLine())!=null)result.append(line);
     }
     answer(id,200,result.toString());
    }catch(Exception ex){answer(id,0,"");}
    finally{if(conn!=null)conn.disconnect();}
   }).start();
  }
  private void answer(int id,int status,String body){
   runOnUiThread(()->{
    if(!isDestroyed()&&(origin+"index.html").equals(reader.getUrl()))
     reader.evaluateJavascript("window.onKadrResult("+id+",{status:"+status+",body:"+org.json.JSONObject.quote(body)+"})",null);
   });
  }
 }
 String marker;
 void turnSite(int dir){
  if(capturing||site.getUrl()==null||!allowed(Uri.parse(site.getUrl())))return;
  library(true);site.requestFocus();
  if(marker==null){
   try(BufferedReader r=new BufferedReader(new InputStreamReader(getAssets().open("marker.js"),"UTF-8"))){
    String line;StringBuilder js=new StringBuilder();while((line=r.readLine())!=null)js.append(line).append("\n");
    marker=js.toString();
   }catch(Exception e){return;}
  }
  site.evaluateJavascript(marker,before->{
   if(before==null||before.length()<3||before.equals("null"))return;
   int key=dir>0?KeyEvent.KEYCODE_DPAD_RIGHT:KeyEvent.KEYCODE_DPAD_LEFT;
   site.dispatchKeyEvent(new KeyEvent(KeyEvent.ACTION_DOWN,key));
   site.dispatchKeyEvent(new KeyEvent(KeyEvent.ACTION_UP,key));
   waitForPage(before,16);
  });
 }
 void waitForPage(String before,int tries){
  if(tries<=0||capturing||site.getVisibility()!=View.VISIBLE)return;
  site.postDelayed(()->{
   if(capturing||site.getVisibility()!=View.VISIBLE||site.getUrl()==null||!allowed(Uri.parse(site.getUrl())))return;
   site.evaluateJavascript(marker,after->{
    if(after!=null&&after.length()>2&&!after.equals("null")&&!before.equals(after)){
     site.postDelayed(()->{if(!capturing&&site.getVisibility()==View.VISIBLE)capture();},230);
    }else waitForPage(before,tries-1);
   });
  },240);
 }
 void library(boolean open){
  reader.setVisibility(open?View.GONE:View.VISIBLE);
  bar.setVisibility(open?View.VISIBLE:View.GONE);
  site.setVisibility(open?View.VISIBLE:View.GONE);
  if(open&&site.getUrl()==null)site.loadUrl("https://com-x.life/");
 }
 boolean capturing=false;
 Bitmap sheet;
 int cols,rows;
 String captureTitle;
 void finishCapture(String payload){
  site.evaluateJavascript("window.__kadrSheet?.close()",null);
  capturing=false;
  if(sheet!=null){sheet.recycle();sheet=null;}
  if(payload==null){
   Toast.makeText(this,"Не удалось получить всю страницу. Откройте комикс и дождитесь загрузки картинки.",Toast.LENGTH_LONG).show();
   return;
  }
  library(false);
  reader.evaluateJavascript("window.receivePage(JSON.parse("+org.json.JSONObject.quote(payload)+"))",null);
 }
 void capture(){
  if(capturing||site.getUrl()==null||!allowed(Uri.parse(site.getUrl())))return;
  capturing=true;
  try(BufferedReader r=new BufferedReader(new InputStreamReader(getAssets().open("pages.js"),"UTF-8"))){
   StringBuilder js=new StringBuilder();String line;
   while((line=r.readLine())!=null)js.append(line).append("\n");
   site.evaluateJavascript(js.toString(),value->{
    try{
     if(value==null||value.length()>6100000)throw new IOException();
     org.json.JSONObject result=new org.json.JSONObject(value);
     captureTitle=site.getTitle();
     if(result.has("images")){
      org.json.JSONArray list=result.getJSONArray("images");
      if(list.length()<1||list.length()>8)throw new IOException();
      for(int i=0;i<list.length();i++)
       if(!list.getString(i).startsWith("data:image/jpeg;base64,"))throw new IOException();
      finishCapture(result.toString());return;
     }
     cols=result.getInt("cols");rows=result.getInt("rows");
     int w=result.getInt("w"),h=result.getInt("h");
     if(cols<1||cols>3||rows<1||rows>6||w<1||h<1||w>3100||h>3100)throw new IOException();
     sheet=Bitmap.createBitmap(w,h,Bitmap.Config.ARGB_8888);
     capturePart(0);
    }catch(Exception e){finishCapture(null);}
   });
  }catch(IOException e){finishCapture(null);}
 }
 void capturePart(int i){
  site.evaluateJavascript("window.__kadrSheet?.move("+i+")",ok->{
   if(!"true".equals(ok)||site.getVisibility()!=View.VISIBLE){finishCapture(null);return;}
   site.postVisualStateCallback(i,new WebView.VisualStateCallback(){
    public void onComplete(long id){
     site.postDelayed(()->{
      if(sheet==null||site.getVisibility()!=View.VISIBLE||!hasWindowFocus()){finishCapture(null);return;}
      try{
       int[] pos=new int[2];site.getLocationInWindow(pos);
       int x=i%cols,y=i/cols;
       int w=sheet.getWidth(),h=sheet.getHeight();
       Rect target=new Rect(w*x/cols,h*y/rows,w*(x+1)/cols,h*(y+1)/rows);
       Bitmap block=Bitmap.createBitmap(target.width(),target.height(),Bitmap.Config.ARGB_8888);
       Rect from=new Rect(pos[0],pos[1],pos[0]+site.getWidth(),pos[1]+site.getHeight());
       PixelCopy.request(getWindow(),from,block,status->{
        try{
         if(status!=PixelCopy.SUCCESS||sheet==null)throw new IOException();
         new Canvas(sheet).drawBitmap(block,null,target,null);block.recycle();
         if(i+1<cols*rows){capturePart(i+1);return;}
         ByteArrayOutputStream buf=new ByteArrayOutputStream();
         sheet.compress(Bitmap.CompressFormat.JPEG,96,buf);
         org.json.JSONArray list=new org.json.JSONArray().put("data:image/jpeg;base64,"+Base64.encodeToString(buf.toByteArray(),Base64.NO_WRAP));
         finishCapture(new org.json.JSONObject().put("images",list).put("title",captureTitle).toString());
        }catch(Exception e){finishCapture(null);}
       },site.getHandler());
      }catch(Exception e){finishCapture(null);}
     },85);
    }
   });
  });
 }
 void button(String title,View.OnClickListener action){
  Button b=new Button(this);b.setText(title);b.setTextSize(12);b.setMinWidth(0);b.setMinimumWidth(0);b.setPadding(8,0,8,0);b.setAllCaps(false);b.setOnClickListener(action);b.setTextColor(0xff0b1234);b.setBackgroundColor(0xffffd338);bar.addView(b,new LinearLayout.LayoutParams(-2,-2,1));
 }
 public void onCreate(Bundle bundle){
  super.onCreate(bundle);
  LinearLayout layout=new LinearLayout(this);layout.setOrientation(LinearLayout.VERTICAL);
  layout.setOnApplyWindowInsetsListener((v,i)->{v.setPadding(i.getSystemWindowInsetLeft(),i.getSystemWindowInsetTop(),i.getSystemWindowInsetRight(),i.getSystemWindowInsetBottom());return i.consumeSystemWindowInsets();});
  bar=new LinearLayout(this);layout.addView(bar);
  reader=new WebView(this);site=new WebView(this);
  for(WebView w:new WebView[]{reader,site}){
   layout.addView(w,new LinearLayout.LayoutParams(-1,0,1));
   WebSettings s=w.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setAllowFileAccess(false);s.setAllowContentAccess(w==reader);
  }
  site.getSettings().setBuiltInZoomControls(true);site.getSettings().setDisplayZoomControls(false);
  button("Читалка",v->library(false));button("Каталог",v->site.loadUrl("https://com-x.life/"));button("Перевести страницу",v->capture());
  site.setWebViewClient(new WebViewClient(){
   public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest req){return req.isForMainFrame()&&!allowed(req.getUrl());}
  });
  reader.addJavascriptInterface(new KadrBridge(),"KadrBridge");
  reader.setWebViewClient(new WebViewClient(){
   public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest req){
    if(req.isForMainFrame()&&allowed(req.getUrl()))library(true);
    return true;
   }
   public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest r){
    String url=r.getUrl().toString();if(!url.startsWith(origin))return null;
    String name=url.substring(origin.length());
    if(!name.matches("index[.]html|ai/(read[.]js|ort[.]webgpu[.]min[.]js|ort-wasm-simd-threaded[.]jsep[.](mjs|wasm)|(det|rec)[.]onnx)|lib/((worker|core|zip|tesseract)[.]js|eng[.]traineddata[.]gz)|(style|lettering|flip|cloud)[.]js|reader[.]css|cover[.]png|Neucha[.]ttf"))return new WebResourceResponse("text/plain","UTF-8",null);
    try{return new WebResourceResponse(name.endsWith(".wasm")?"application/wasm":name.endsWith(".onnx")||name.endsWith("gz")?"application/octet-stream":name.endsWith("png")?"image/png":name.endsWith("css")?"text/css":name.endsWith("js")?"application/javascript":name.endsWith("ttf")?"font/ttf":"text/html","UTF-8",getAssets().open(name));}catch(IOException e){return null;}
   }
  });
  reader.setWebChromeClient(new WebChromeClient(){
   public boolean onShowFileChooser(WebView w,ValueCallback<Uri[]> cb,FileChooserParams params){
    if(files!=null)files.onReceiveValue(null);files=cb;
    Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
    String[] types=params.getAcceptTypes();
    if(types.length>0&&types[0].startsWith("image/"))i.setType("image/*");
    i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,params.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE);
    try{startActivityForResult(i,1);}catch(android.content.ActivityNotFoundException ex){files=null;cb.onReceiveValue(null);}return true;
   }
  });
  setContentView(layout);library(false);reader.loadUrl(origin+"index.html");
 }
 protected void onActivityResult(int code,int result,Intent data){
  super.onActivityResult(code,result,data);
  if(files==null)return;Uri[] urls=null;
  if(result==RESULT_OK&&data!=null){
   if(data.getClipData()!=null){urls=new Uri[data.getClipData().getItemCount()];for(int i=0;i<urls.length;i++)urls[i]=data.getClipData().getItemAt(i).getUri();}
   else if(data.getData()!=null)urls=new Uri[]{data.getData()};
  }files.onReceiveValue(urls);files=null;
 }
 public void onBackPressed(){if(capturing)return;if(site.getVisibility()==View.VISIBLE){if(site.canGoBack())site.goBack();else library(false);}else reader.evaluateJavascript("Boolean(window.readerBack && window.readerBack())",value->{if(!"true".equals(value))finish();});}
}
