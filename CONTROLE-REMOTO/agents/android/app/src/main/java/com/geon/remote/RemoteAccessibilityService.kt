package com.geon.remote

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.GestureDescription
import android.graphics.Path
import android.os.Build
import android.view.accessibility.AccessibilityNodeInfo
import org.json.JSONObject

class RemoteAccessibilityService : AccessibilityService() {
    companion object {
        @Volatile var instance: RemoteAccessibilityService? = null
            private set
        fun execute(command: JSONObject): Boolean = instance?.runCommand(command) ?: false
    }

    override fun onServiceConnected() { super.onServiceConnected(); instance = this }
    override fun onDestroy() { instance = null; super.onDestroy() }
    override fun onAccessibilityEvent(event: android.view.accessibility.AccessibilityEvent?) {}
    override fun onInterrupt() {}

    private fun runCommand(command: JSONObject): Boolean {
        return try {
            val data = command.optJSONObject("data") ?: JSONObject()
            when (command.optString("name")) {
                "pointer.click" -> {
                    val display = resources.displayMetrics
                    val x = (display.widthPixels / 2f)
                    val y = (display.heightPixels / 2f)
                    val path = Path().apply { moveTo(x, y) }
                    val gesture = GestureDescription.Builder()
                        .addStroke(GestureDescription.StrokeDescription(path, 0, 80))
                        .build()
                    dispatchGesture(gesture, null, null)
                }
                "text.insert" -> {
                    val text = data.optString("text")
                    if (text.isBlank() || text.length > 500) false else {
                        val root = rootInActiveWindow
                        val node = findFocusedEditable(root)
                        val ok = if (node != null && Build.VERSION.SDK_INT >= 21) {
                            val args = android.os.Bundle().apply {
                                putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, text)
                            }
                            node.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args)
                        } else false
                        root?.recycle()
                        ok
                    }
                }
                else -> false
            }
        } catch (_: Exception) { false }
    }

    private fun findFocusedEditable(root: AccessibilityNodeInfo?): AccessibilityNodeInfo? {
        if (root == null) return null
        if (root.isFocused && root.isEditable) return root
        for (i in 0 until root.childCount) {
            val found = findFocusedEditable(root.getChild(i))
            if (found != null) return found
        }
        return null
    }
}
