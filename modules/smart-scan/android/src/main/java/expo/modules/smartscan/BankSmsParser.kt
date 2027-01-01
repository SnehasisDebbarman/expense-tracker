package expo.modules.smartscan

import java.text.SimpleDateFormat
import java.util.Date
import java.util.GregorianCalendar
import java.util.Locale
import java.util.TimeZone
import kotlin.math.roundToLong

internal data class BankCandidate(
  val amount: Double, val kind: String, val merchant: String,
  val payment: String, val date: String, val dateEstimated: Boolean
)

/** Conservative processing of completed INR alerts from service senders.
 * Never retain message text, full sender address, references, account numbers or OTPs. */
internal object BankSmsParser {
  private val serviceSender = Regex("^(?:[A-Z]{2}-[A-Z0-9]{5,8}(?:-[A-Z])?|[A-Z][A-Z0-9]{4,10}|[0-9]{5,8})$")
  private val currency = Regex("""(?:₹|\bINR\b|\bRs\.?)\s*((?:\d{1,3}(?:,\d{2})*,\d{3}|\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?)(?![\d,]|\.\d)""",RegexOption.IGNORE_CASE)
  private val debit = Regex("""\b(debited|spent|paid|withdrawn|sent|purchased|deducted|transferred\s+to)\b""",RegexOption.IGNORE_CASE)
  private val credit = Regex("""\b(credited|received|deposited|refund(?:ed)?|cashback)\b""",RegexOption.IGNORE_CASE)
  private val direction = Regex(debit.pattern+"|"+credit.pattern,RegexOption.IGNORE_CASE)
  private val blocked = Regex("""\b(?:otp|one[ -]time password|verification code|security code|do not share|transaction (?:failed|declined|unsuccessful|reversed|pending)|payment (?:failed|declined|due|reminder|pending|received towards (?:your )?credit card)|amount due|minimum due|not (?:debited|credited)|will be (?:debited|credited|deducted)|scheduled (?:debit|payment)|autopay mandate|credit card bill (?:paid|payment)|card payment received|transaction request|collect request|payment request|available credit limit)\b""",RegexOption.IGNORE_CASE)
  private val balancePrefix = Regex("""(?:avl\.?\s*(?:bal|balance)|available\s+(?:bal|balance|limit)|balance|limit|outstanding)\s*[:=.-]?\s*$""",RegexOption.IGNORE_CASE)
  private val merchantPattern = Regex("""\b(?:at|to|from|towards)\s+([a-z][a-z0-9 &.'_-]{1,60}?)(?=\s+(?:on|via|using|ref|txn|upi ref|avl|available|balance|a/c|account|card|to|from)\b|[;,\n]|$)""",RegexOption.IGNORE_CASE)
  private val unsafeMerchant = Regex("""^(?:your|a/c|account|bank|card|upi|inr|rs|the account)\b""",RegexOption.IGNORE_CASE)
  private val knownMerchant = Regex("""\b(swiggy|zomato|blinkit|zepto|amazon|flipkart|myntra|irctc|uber|rapido|airtel|jio|netflix|youtube|salary|refund)\b""",RegexOption.IGNORE_CASE)
  private val dateIso = Regex("""\b(20\d{2})[-/](\d{1,2})[-/](\d{1,2})\b""")
  private val dateDmy = Regex("""\b(\d{1,2})[-/](\d{1,2})[-/](20\d{2}|\d{2})\b""")
  private val dateWords = Regex("""\b(\d{1,2})[- ](Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)[- ,]+(20\d{2}|\d{2})\b""",RegexOption.IGNORE_CASE)
  private val nextDirection = Regex("""^\s*(?:(?:has been|was|is|successfully)\s+)?("""+direction.pattern+")",RegexOption.IGNORE_CASE)
  private data class Amount(val value:Double,val kind:String,val distance:Int)

  fun parse(sender: String, message: String, receivedAt: Long, zone: TimeZone = TimeZone.getDefault()): BankCandidate? {
    if (!serviceSender.matches(sender.trim().uppercase(Locale.ROOT))) return null
    if (message.length > 4000 || blocked.containsMatchIn(message)) return null
    if(debit.containsMatchIn(message)&&credit.containsMatchIn(message))return null // Ambiguous transfer direction; manual import remains available.
    val amounts = currency.findAll(message).mapNotNull { match ->
      val pos=match.range.first
      val before=message.substring(maxOf(0,pos-78),pos)
      val after=message.substring(match.range.last+1,minOf(message.length,match.range.last+79))
      if (balancePrefix.containsMatchIn(before)) return@mapNotNull null
      val prev=direction.findAll(before).lastOrNull()
      val next=nextDirection.find(after)
      val term=next?.groupValues?.get(1) ?: prev?.value ?: return@mapNotNull null
      val distance=if(next!=null)0 else before.length-(prev!!.range.last+1)
      if(distance>60)return@mapNotNull null
      val number=match.groupValues[1].replace(",","").toDoubleOrNull() ?: return@mapNotNull null
      if(!number.isFinite() || number<=0 || number>999999999.99)return@mapNotNull null
      Amount((number*100).roundToLong()/100.0,if(credit.containsMatchIn(term))"income" else "expense",distance)
    }.sortedBy { it.distance }.toList()
    val best=amounts.firstOrNull() ?: return null
    if(amounts.drop(1).any { it.distance==best.distance && (it.value!=best.value || it.kind!=best.kind) })return null
    val merchant=merchantPattern.findAll(message).map { it.groupValues[1].trim() }
      .filterNot { unsafeMerchant.containsMatchIn(it) || it.contains('@') }
      .map { it.replace(Regex("""\b[0-9Xx*]{4,}\b"""),"").trim() }
      .firstOrNull { it.isNotBlank() && it.any(Char::isLetter) }
      ?: knownMerchant.find(message)?.value ?: "Bank transaction"
    val payment=when {
      Regex("""\bupi\b""",RegexOption.IGNORE_CASE).containsMatchIn(message)->"UPI"
      Regex("""\b(card|visa|mastercard|rupay)\b""",RegexOption.IGNORE_CASE).containsMatchIn(message)->"Card"
      Regex("""\b(cash|withdrawn)\b""",RegexOption.IGNORE_CASE).containsMatchIn(message)->"Cash"
      else->"Bank transfer"
    }
    val date=extractDate(message,receivedAt,zone)
    return BankCandidate(best.value,best.kind,merchant.take(64),payment,date.first,date.second)
  }

  private fun extractDate(message:String,receivedAt:Long,zone:TimeZone):Pair<String,Boolean>{
    val iso=dateIso.find(message); val words=dateWords.find(message); val dmy=dateDmy.find(message)
    val parts=when {
      iso!=null->listOf(iso.groupValues[1].toInt(),iso.groupValues[2].toInt(),iso.groupValues[3].toInt())
      words!=null->listOf(words.groupValues[3].toInt(),listOf("jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec").indexOf(words.groupValues[2].take(3).lowercase(Locale.ROOT))+1,words.groupValues[1].toInt())
      dmy!=null->listOf(dmy.groupValues[3].toInt(),dmy.groupValues[2].toInt(),dmy.groupValues[1].toInt())
      else->null
    }
    if(parts!=null){
      try{
        val cal=GregorianCalendar(zone).apply{isLenient=false;clear();set(if(parts[0]<100)parts[0]+2000 else parts[0],parts[1]-1,parts[2])}
        return format(cal.timeInMillis,zone) to false
      }catch(_:IllegalArgumentException){}
    }
    return format(receivedAt,zone) to true
  }
  private fun format(epoch:Long,zone:TimeZone)=SimpleDateFormat("yyyy-MM-dd",Locale.US).apply{timeZone=zone}.format(Date(epoch))
}
