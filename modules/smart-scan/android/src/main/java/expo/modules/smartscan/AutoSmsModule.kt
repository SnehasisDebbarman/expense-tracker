package expo.modules.smartscan

import android.Manifest
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.provider.Telephony
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONArray
import org.json.JSONObject
import java.security.MessageDigest
import java.util.Locale

/** Private device-local queue. Receiver and module run in the same application process. */
internal object AutoSmsStore {
  private const val STORE = "expense_auto_sms_v1"
  private const val MAX_PENDING = 100
  private const val MAX_SEEN = 300
  private const val THIRTY_DAYS = 30L * 24 * 60 * 60 * 1000
  private const val TWO_DAYS = 2L * 24 * 60 * 60 * 1000
  private fun prefs(context:Context)=context.getSharedPreferences(STORE,Context.MODE_PRIVATE)
  fun declared(context:Context):Boolean=try {
    context.packageManager.getPackageInfo(context.packageName,PackageManager.GET_PERMISSIONS).requestedPermissions?.contains(Manifest.permission.RECEIVE_SMS)==true
  }catch(_:Exception){false}
  fun granted(context:Context)=context.checkSelfPermission(Manifest.permission.RECEIVE_SMS)==PackageManager.PERMISSION_GRANTED
  @Synchronized fun enabled(context:Context):Boolean {
    val opted=prefs(context).getBoolean("enabled",false)
    if(opted && (!granted(context)||!declared(context))) { setEnabled(context,false);return false }
    return opted
  }
  @Synchronized fun setEnabled(context:Context,value:Boolean){
    if(value){
      check(declared(context)&&granted(context)) {"SMS permission is not available or was denied"}
      check(prefs(context).edit().putBoolean("enabled",true).commit()) {"Could not enable detection"}
    }else{
      check(prefs(context).edit().clear().commit()) {"Could not disable detection"}
    }
  }
  private fun records(context:Context,key:String):List<JSONObject> = try {
    val array=JSONArray(prefs(context).getString(key,"[]") ?: "[]")
    (0 until array.length()).mapNotNull{array.optJSONObject(it)}
  }catch(_:Exception){emptyList()}
  private fun array(rows:List<JSONObject>)=JSONArray(rows)
  @Synchronized fun pending(context:Context):List<JSONObject>{
    if(!enabled(context))return emptyList()
    val now=System.currentTimeMillis()
    val rows=records(context,"pending")
    val fresh=rows.filter{it.optLong("detectedAt") in (now-THIRTY_DAYS)..now}
    if(fresh.size!=rows.size)prefs(context).edit().putString("pending",array(fresh).toString()).commit()
    return fresh
  }
  @Synchronized fun acknowledge(context:Context,id:String){
    val rows=pending(context).filterNot{it.optString("id")==id}
    check(prefs(context).edit().putString("pending",array(rows).toString()).commit()){"Could not update pending alerts"}
  }
  @Synchronized fun capture(context:Context,sender:String,body:String,receivedAt:Long){
    if(!enabled(context))return
    val now=System.currentTimeMillis()
    val candidate=BankSmsParser.parse(sender,body,receivedAt.takeIf{it>0}?:now)?:return
    // Only local hashes for exact duplicate alerts. Raw SMS and sender are never persisted.
    val digest=MessageDigest.getInstance("SHA-256").digest(
      (sender.uppercase(Locale.ROOT)+"\u0000"+body.trim().replace(Regex("\\s+")," ")).toByteArray(Charsets.UTF_8)
    ).joinToString(""){"%02x".format(it.toInt() and 0xff)}
    val existing=pending(context)
    val seen=records(context,"seen").filter{it.optLong("detectedAt") in (now-TWO_DAYS)..now}
    if(seen.any{it.optString("hash")==digest}||existing.any{it.optString("fingerprint")==digest})return
    val row=JSONObject().put("id",java.util.UUID.randomUUID().toString()).put("fingerprint",digest)
      .put("amount",candidate.amount).put("kind",candidate.kind).put("notes",candidate.merchant)
      .put("payment",candidate.payment).put("date",candidate.date).put("dateEstimated",candidate.dateEstimated).put("detectedAt",now)
    val nextSeen=(listOf(JSONObject().put("hash",digest).put("detectedAt",now))+seen).take(MAX_SEEN)
    val nextPending=(listOf(row)+existing).take(MAX_PENDING)
    prefs(context).edit().putString("pending",array(nextPending).toString()).putString("seen",array(nextSeen).toString()).commit()
  }
}

/** Manifest requires the protected BROADCAST_SMS sender permission. */
class IncomingBankSmsReceiver:BroadcastReceiver(){
  override fun onReceive(context:Context,intent:Intent){
    if(intent.action!=Telephony.Sms.Intents.SMS_RECEIVED_ACTION)return
    try{
      if(!AutoSmsStore.enabled(context))return
      val messages=Telephony.Sms.Intents.getMessagesFromIntent(intent)
      if(messages.isEmpty())return
      val sender=messages.first().originatingAddress?:return
      if(messages.any{it.originatingAddress!=sender})return
      val body=messages.joinToString(""){it.messageBody.orEmpty()}
      AutoSmsStore.capture(context,sender,body,messages.first().timestampMillis)
    }catch(_:Exception){
      // Discard malformed broadcasts; never log message data.
    }
  }
}
class AutoSmsModule:Module(){
  private fun context():Context = appContext.reactContext?:throw IllegalStateException("App context unavailable")
  override fun definition()=ModuleDefinition {
    Name("ExpenseAutoSms")
    AsyncFunction("status"){
      val c=context()
      mapOf("supported" to AutoSmsStore.declared(c),"permissionGranted" to AutoSmsStore.granted(c),
        "enabled" to AutoSmsStore.enabled(c),"pendingCount" to AutoSmsStore.pending(c).size)
    }
    AsyncFunction("setEnabled"){value:Boolean->AutoSmsStore.setEnabled(context(),value)}
    AsyncFunction("pending"){
      val rows=AutoSmsStore.pending(context()).map{r->JSONObject(r.toString()).apply{remove("fingerprint")}}
      JSONArray(rows).toString()
    }
    AsyncFunction("acknowledge"){id:String->AutoSmsStore.acknowledge(context(),id)}
  }
}
