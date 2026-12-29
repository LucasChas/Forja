package com.forja.wear

import android.net.Uri
import android.os.Bundle
import android.os.VibrationEffect
import android.os.VibratorManager
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.lifecycleScope
import androidx.wear.compose.foundation.lazy.ScalingLazyColumn
import androidx.wear.compose.foundation.lazy.rememberScalingLazyListState
import androidx.wear.compose.material.Button
import androidx.wear.compose.material.ButtonDefaults
import androidx.wear.compose.material.MaterialTheme
import androidx.wear.compose.material.Text
import androidx.wear.compose.material.TimeText
import com.google.android.gms.wearable.DataClient
import com.google.android.gms.wearable.DataEvent
import com.google.android.gms.wearable.DataEventBuffer
import com.google.android.gms.wearable.DataMapItem
import com.google.android.gms.wearable.Wearable
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import org.json.JSONObject
import java.util.Locale

// Colores de FORJA.
private val Navy = Color(0xFF0B1F3A)
private val Red = Color(0xFFFF4D40)
private val Blue = Color(0xFF5BA8FF)
private val Muted = Color(0xFF9AA9BF)

/** La serie que toca, tal como la manda el teléfono. */
data class Current(
    val beId: String, val exercise: String, val set: Int, val total: Int,
    val reps: Int?, val repsText: String, val weight: Double, val unit: String,
    val perSide: Boolean, val compound: Boolean,
)

data class Workout(
    val active: Boolean, val block: String, val current: Current?, val restEndsAt: Long?,
    val next: String, val done: Int, val totalSets: Int,
)

fun parseWorkout(json: String): Workout? = try {
    val o = JSONObject(json)
    val c = o.optJSONObject("current")
    Workout(
        active = o.optBoolean("active", false),
        block = o.optString("block", ""),
        current = c?.let {
            Current(
                beId = it.getString("beId"), exercise = it.optString("exercise"), set = it.optInt("set", 1), total = it.optInt("total", 1),
                reps = if (it.isNull("reps")) null else it.optInt("reps"), repsText = it.optString("repsText", ""),
                weight = it.optDouble("weight", 0.0), unit = it.optString("unit", "kg"),
                perSide = it.optBoolean("perSide", false), compound = it.optBoolean("compound", false),
            )
        },
        restEndsAt = if (o.isNull("restEndsAt") || !o.has("restEndsAt")) null else o.optLong("restEndsAt"),
        next = o.optString("next", ""),
        done = o.optInt("done", 0), totalSets = o.optInt("totalSets", 0),
    )
} catch (e: Exception) {
    null
}

fun fmtWeight(v: Double): String =
    if (v % 1.0 == 0.0) v.toLong().toString() else String.format(Locale("es", "AR"), "%.2f", v).trimEnd('0').trimEnd(',')

class MainActivity : ComponentActivity(), DataClient.OnDataChangedListener {
    private var workout by mutableStateOf<Workout?>(null)
    private var connected by mutableStateOf(true)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { MaterialTheme { App() } }
    }

    override fun onResume() {
        super.onResume()
        Wearable.getDataClient(this).addListener(this)
        lifecycleScope.launch {
            // Último estado guardado por el teléfono, y le pedimos uno fresco.
            try {
                val items = Wearable.getDataClient(this@MainActivity)
                    .getDataItems(Uri.parse("wear://*/forja/state")).await()
                for (item in items) {
                    DataMapItem.fromDataItem(item).dataMap.getString("json")?.let { apply(it) }
                }
                items.release()
            } catch (_: Exception) {}
            connected = send("/forja/hello", "{}") > 0
        }
    }

    override fun onPause() {
        super.onPause()
        Wearable.getDataClient(this).removeListener(this)
    }

    override fun onDataChanged(events: DataEventBuffer) {
        for (event in events) {
            if (event.type == DataEvent.TYPE_CHANGED && event.dataItem.uri.path == "/forja/state") {
                DataMapItem.fromDataItem(event.dataItem).dataMap.getString("json")?.let { apply(it) }
            }
        }
    }

    private fun apply(json: String) {
        val w = parseWorkout(json) ?: return
        workout = w
        // Pantalla encendida mientras hay un entrenamiento en curso.
        if (w.active) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    }

    /** Manda un mensaje al teléfono. Devuelve a cuántos teléfonos llegó. */
    private suspend fun send(path: String, json: String): Int = try {
        val nodes = Wearable.getNodeClient(this).connectedNodes.await()
        var ok = 0
        for (n in nodes) {
            try {
                Wearable.getMessageClient(this).sendMessage(n.id, path, json.toByteArray()).await()
                ok++
            } catch (_: Exception) {}
        }
        ok
    } catch (_: Exception) {
        0
    }

    private fun action(json: JSONObject) {
        lifecycleScope.launch { connected = send("/forja/action", json.toString()) > 0 }
    }

    fun vibrate(long: Boolean) {
        val vm = getSystemService(VibratorManager::class.java) ?: return
        val effect = if (long) VibrationEffect.createWaveform(longArrayOf(0, 400, 200, 400), -1)
        else VibrationEffect.createOneShot(150, VibrationEffect.DEFAULT_AMPLITUDE)
        vm.defaultVibrator.vibrate(effect)
    }

    @Composable
    fun App() {
        val w = workout
        val listState = rememberScalingLazyListState()
        Box(Modifier.fillMaxSize()) {
            TimeText()
            when {
                w == null || !w.active -> Waiting(connected)
                w.restEndsAt != null && w.restEndsAt > System.currentTimeMillis() -> Rest(w)
                w.current != null -> SetScreen(w, w.current, listState)
                else -> Message("¡Listo!", "Terminaste todas las series. Guardá el entrenamiento en el teléfono.")
            }
        }
    }

    @Composable
    fun Waiting(connected: Boolean) {
        Message(
            "FORJA",
            if (connected) "Empezá un entrenamiento en el teléfono y lo vas a ver acá."
            else "No encuentro el teléfono. Revisá que esté cerca y con FORJA abierta.",
        )
    }

    @Composable
    fun Message(title: String, text: String) {
        Column(
            Modifier.fillMaxSize().padding(horizontal = 24.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Text(title, fontSize = 22.sp, fontWeight = FontWeight.Bold, color = Color.White, textAlign = TextAlign.Center)
            Spacer(Modifier.height(6.dp))
            Text(text, fontSize = 13.sp, color = Muted, textAlign = TextAlign.Center)
        }
    }

    /** Descanso: cuenta regresiva, vibración a 10 s y al final, +15 s y saltar. */
    @Composable
    fun Rest(w: Workout) {
        val ends = w.restEndsAt ?: return
        var now by remember { mutableLongStateOf(System.currentTimeMillis()) }
        var warned by remember(ends) { mutableStateOf(false) }
        LaunchedEffect(ends) {
            while (true) {
                now = System.currentTimeMillis()
                val left = ends - now
                if (!warned && left in 1..10_000) { warned = true; vibrate(false) }
                if (left <= 0) { vibrate(true); workout = w.copy(restEndsAt = null); break }
                delay(250)
            }
        }
        val left = ((ends - now).coerceAtLeast(0) + 999) / 1000
        Column(
            Modifier.fillMaxSize().padding(horizontal = 20.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Text("DESCANSO", fontSize = 12.sp, color = Muted, fontWeight = FontWeight.Bold)
            Text(String.format(Locale.US, "%d:%02d", left / 60, left % 60), fontSize = 44.sp, fontWeight = FontWeight.Bold, color = if (left <= 10) Red else Color.White)
            Text(w.next, fontSize = 12.sp, color = Muted, textAlign = TextAlign.Center, maxLines = 3, overflow = TextOverflow.Ellipsis)
            Spacer(Modifier.height(8.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(onClick = { action(JSONObject().put("type", "rest").put("delta", 15)) }, colors = ButtonDefaults.secondaryButtonColors(), modifier = Modifier.size(48.dp)) {
                    Text("+15", fontSize = 13.sp)
                }
                Button(onClick = { action(JSONObject().put("type", "skipRest")); workout = w.copy(restEndsAt = null) }, colors = ButtonDefaults.buttonColors(backgroundColor = Red), modifier = Modifier.size(48.dp)) {
                    Text("Ya", fontSize = 13.sp, color = Color.White)
                }
            }
        }
    }

    /** La serie que toca: ejercicio, objetivo, ajustar reps y peso, y marcarla como hecha. */
    @Composable
    fun SetScreen(w: Workout, c: Current, listState: androidx.wear.compose.foundation.lazy.ScalingLazyListState) {
        var reps by remember(c.beId, c.set) { mutableStateOf(c.reps ?: 0) }
        var weight by remember(c.beId, c.set) { mutableStateOf(c.weight) }
        val step = if (c.unit == "lb") 5.0 else if (c.perSide) 1.25 else 2.5
        ScalingLazyColumn(Modifier.fillMaxSize(), state = listState, horizontalAlignment = Alignment.CenterHorizontally) {
            item { Text("SERIE ${c.set} DE ${c.total}", fontSize = 11.sp, color = Muted, fontWeight = FontWeight.Bold) }
            item {
                Text(c.exercise, fontSize = 17.sp, fontWeight = FontWeight.Bold, color = Color.White, textAlign = TextAlign.Center,
                    maxLines = 2, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(horizontal = 12.dp))
            }
            if (c.compound) {
                item { Text("${c.repsText} reps · ${fmtWeight(weight)} ${c.unit}", fontSize = 15.sp, color = Blue) }
            } else {
                item { Stepper("reps", reps.toString(), { reps = (reps - 1).coerceAtLeast(0) }, { reps += 1 }) }
                if (c.weight > 0 || weight > 0) {
                    item {
                        Stepper(if (c.perSide) "${c.unit} por lado" else c.unit, fmtWeight(weight),
                            { weight = (weight - step).coerceAtLeast(0.0) }, { weight += step })
                    }
                }
            }
            item {
                Button(
                    onClick = {
                        val o = JSONObject().put("type", "done").put("beId", c.beId).put("set", c.set)
                        if (!c.compound) o.put("reps", reps).put("weight", weight)
                        vibrate(false)
                        action(o)
                    },
                    colors = ButtonDefaults.buttonColors(backgroundColor = Red),
                    modifier = Modifier.fillMaxWidth(0.8f).padding(top = 6.dp),
                ) { Text("HECHA", fontWeight = FontWeight.Bold, color = Color.White) }
            }
            item { Text("${w.done} de ${w.totalSets} series · ${w.block}", fontSize = 11.sp, color = Muted, modifier = Modifier.padding(top = 4.dp)) }
        }
    }

    @Composable
    fun Stepper(label: String, value: String, minus: () -> Unit, plus: () -> Unit) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Button(onClick = minus, colors = ButtonDefaults.secondaryButtonColors(), modifier = Modifier.size(36.dp)) { Text("−") }
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text(value, fontSize = 24.sp, fontWeight = FontWeight.Bold, color = Color.White)
                Text(label, fontSize = 10.sp, color = Muted)
            }
            Button(onClick = plus, colors = ButtonDefaults.secondaryButtonColors(), modifier = Modifier.size(36.dp)) { Text("+") }
        }
    }
}
