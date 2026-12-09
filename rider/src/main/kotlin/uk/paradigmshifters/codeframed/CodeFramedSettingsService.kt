package uk.paradigmshifters.codeframed

import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.components.PersistentStateComponent
import com.intellij.openapi.components.State
import com.intellij.openapi.components.Storage

@State(
    name = "CodeFramedSettings",
    storages = [Storage("codeframed.xml")]
)
class CodeFramedSettingsService : PersistentStateComponent<CodeFramedSettingsService.State> {

    data class State(
        var lookJson: String = "",
        var configJson: String = "",
        var saveFolder: String = "",
        var recentsJson: String = "[]"
    )

    private var state = State()

    override fun getState(): State = state

    override fun loadState(state: State) {
        this.state = state
    }

    companion object {
        fun getInstance(): CodeFramedSettingsService =
            ApplicationManager.getApplication().getService(CodeFramedSettingsService::class.java)
    }
}
