package expo.modules.smartscan
import org.junit.Assert.*
import org.junit.Test
import java.util.TimeZone

class BankSmsParserTest {
  private val now=1798761600000L // 2027-01-01 UTC
  private val utc=TimeZone.getTimeZone("UTC")
  private fun parse(text:String,sender:String="AX-ICICIB-S")=BankSmsParser.parse(sender,text,now,utc)
  @Test fun debitIgnoresBalance(){
    val r=parse("INR 1,250.50 debited from your A/c XX1234 to Swiggy on 31-12-2026 via UPI. Avl Bal INR 55,000.00")!!
    assertEquals(1250.5,r.amount,0.001);assertEquals("expense",r.kind)
    assertEquals("Swiggy",r.merchant);assertEquals("UPI",r.payment);assertEquals("2026-12-31",r.date);assertFalse(r.dateEstimated)
  }
  @Test fun creditAndIndianGrouping(){
    val r=parse("Your account is credited with INR 1,40,000.00 on 01-Jan-27 towards Salary")!!
    assertEquals(140000.0,r.amount,0.001);assertEquals("income",r.kind)
    assertEquals("Salary",r.merchant);assertEquals("2027-01-01",r.date)
  }
  @Test fun ignoresPersonalOtpAndPending(){
    for (s in listOf("OTP 123456 for INR 100 payment", "Transaction failed. INR 500 debited", "INR 500 will be debited tomorrow","Payment due INR 600","Credit card bill paid INR 500","Available balance INR 500","INR 200 not debited","Payment request INR 400","Transaction pending INR 500 debited")) assertNull(s,parse(s))
    assertNull(parse("INR 500 paid to Zomato","+919876543210"))
  }
  @Test fun shortCodeAndReceiptDateFallback(){
    val r=parse("INR 321.45 debited to Swiggy via UPI","567890")!!
    assertEquals(321.45,r.amount,0.001);assertEquals("2027-01-01",r.date);assertTrue(r.dateEstimated)
  }
  @Test fun refundAndCreditCard(){
    val r=parse("INR 123.00 refunded to your card on 01/01/2027")!!
    assertEquals("income",r.kind);assertEquals("Card",r.payment)
    assertEquals("Bank transaction",parse("INR 9.00 debited to your account via UPI")!!.merchant)
  }
}
