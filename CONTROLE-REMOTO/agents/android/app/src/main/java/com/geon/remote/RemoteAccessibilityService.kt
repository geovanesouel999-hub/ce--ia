package com.geon.remote

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.GestureDescription
import android.graphics.Path
import android.view.accessibility.AccessibilityNodeInfo
import org.json.JSONObject

class RemoteAccessibilityService : AccessibilityService() {
    companion object {
        @Volatile var instance: RemoteAccessibilityService? = null
            private set

        fun execute(command: JSONObject): Boolean = instance?.runCommand(command) ?: false
    }

    override fun onServiceConnected() {
        super.onServiceConnected()
        instance = this
    }

    override fun onDestroy() {
        if (instance === this) instance = null
        super.onDestroy()
    }

    override fun onAccessibilityEvent(event: android.view.accessibility.AccessibilityEvent?) {}
    override fun onInterrupt() {}

    private fun runCommand(command: JSONObject): Boolean {
        return try {
            val data = command.optJSONObject("data") ?: JSONObject()
            when (command.optString("name")) {
                "pointer.click" -> performTap(data)
                "text.insert" -> insertText(data)
                else -> false
            }
        } catch (_: Exception) {
            false
        }
    }

    private fun performTap(data: JSONObject): Boolean {
        if (data.optString("button", "left") != "left") return false
        if (!data.has("x") || !data.has("y")) return false
        val x = data.optDouble("x", Double.NaN)
        val y = data.optDouble("y", Double.NaN)
        val metrics = resources.displayMetrics
        if (!x.isFinite() || !y.isFinite()) return false
        if (x < 0 || y < 0 || x >= metrics.widthPixels || y >= metrics.heightPixels) return false

        val path = Path().apply { moveTo(x.toFloat(), y.toFloat()) }
        val gesture = GestureDescription.Builder()
            .addStroke(GestureDescription.StrokeDescription(path, 0, 80))
            .build()
        return dispatchGesture(gesture, null, null)
    }

    private fun insertText(data: JSONObject): Boolean {
        val text = data.optString("text")
        if (text.isBlank() || text.length > 500) return false

        val root = rootInActiveWindow ?: return false
        val focused = try {
            root.findFocus(AccessibilityNodeInfo.FOCUS_INPUT)
        } finally {
            root.recycle()
        } ?: return false

        return try {
            if (!focused.isEditable || !focused.isEnabled) return false
            val args = android.os.Bundle().apply {
                putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, text)
            }
            focused.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args)
        } finally {
            focused.recycle()
        }
    }
}
