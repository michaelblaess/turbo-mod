// Widget: the TODO list.

import type { EngineInterface } from 'claude-code'
import { isSecondPress } from '../actions/common'
import {
  archiveDoneTodos,
  copyTodos,
  editTodo,
  isDoublePress,
  readTodos,
  saveTodo,
  TODO_INPUT,
  writeTodos,
} from '../actions/todo'
import { changeTodo, fitTodoText } from '../todo'
import type { View } from './view'

export function todoWidget($: EngineInterface, view: View) {
  const {
    Box,
    Text,
    Button,
    Input,
    look,
    armedKey,
    t,
    todoState,
    columns,
    ink,
    chip,
    isTodoFolded,
    sortedTodos,
    shownTodos,
    openTodos,
    doneTodos,
    todoNote,
    press,
    head,
    rule,
  } = view

  return [
    rule,
    head('todo', t.todo, todoNote.length > 0 ? '' : t.todoOpen(openTodos)),
    !isTodoFolded && (
      <Box flexDirection="column" marginLeft={2}>
        {todoNote.length > 0 && (
          <Text color={look.warn} wrap="wrap">
            {todoNote}
          </Text>
        )}
        {todoNote.length === 0 && todoState.list.length === 0 && todoState.editing === -2 && (
          <Text dimColor {...ink}>
            {t.todoEmpty}
          </Text>
        )}
        {shownTodos.map(item =>
          todoState.editing === item.line && Input !== undefined ? (
            <Input
              key={TODO_INPUT}
              value={item.text}
              submitLabel={t.todoSave}
              autoFocus
              onSubmit={value => saveTodo($, item, value)}
            />
          ) : (
            <Box flexDirection="row" columnGap={1}>
              <Box flexShrink={0} flexDirection="row" columnGap={1}>
                {press(`todo:done:${item.line}`, item.isDone ? '[x]' : '[ ]', () =>
                  writeTodos($, content => changeTodo(content, item, now => ({ ...now, isDone: !now.isDone }))),
                )}
                {press(
                  `todo:remove:${item.line}`,
                  armedKey === `todo:remove:${item.line}` ? t.confirmRun : '✕',
                  async () => {
                    if (await isSecondPress($, `todo:remove:${item.line}`)) {
                      await writeTodos($, content => changeTodo(content, item, () => undefined))
                    }
                  },
                  true,
                )}
              </Box>
              <Box flexShrink={1}>
                {item.isDone ? (
                  <Text dimColor strikethrough wrap="truncate-end">
                    {item.text}
                  </Text>
                ) : (
                  // The text is a button, so it can be pressed: twice in a row opens the field
                  <Box {...chip}>
                    <Button
                      key={`todo:text:${item.line}`}
                      plain
                      onPress={async () => {
                        if (await isDoublePress($, `todo:text:${item.line}`)) await editTodo($, item.line)
                      }}
                    >
                      {fitTodoText(item.text, columns - 9)}
                    </Button>
                  </Box>
                )}
              </Box>
            </Box>
          ),
        )}
        {sortedTodos.length > shownTodos.length && (
          <Text dimColor {...ink}>
            {t.more(sortedTodos.length - shownTodos.length)}
          </Text>
        )}
        {todoState.editing === -1 && Input !== undefined && (
          <Input
            key={TODO_INPUT}
            placeholder={t.todoPlaceholder}
            submitLabel={t.todoSave}
            autoFocus
            onSubmit={value => saveTodo($, undefined, value)}
          />
        )}
        {todoNote !== t.todoNotes['in-repo'] && (
          <Box flexDirection="row" flexWrap="wrap" columnGap={2}>
            {Input !== undefined && todoState.editing === -2 && press('todo:add', '+', () => editTodo($, -1))}
            {todoState.editing !== -2 && press('todo:cancel', t.todoCancel, () => editTodo($, -2), true)}
            {doneTodos > 0 &&
              press(
                'todo:tidy',
                armedKey === 'todo:tidy' ? t.confirmRun : t.todoTidy(doneTodos),
                async () => {
                  if (await isSecondPress($, 'todo:tidy')) await archiveDoneTodos($)
                },
                true,
              )}
            {openTodos > 0 &&
              todoState.editing === -2 &&
              press(
                'todo:copy',
                t.todoCopy,
                async () => {
                  const message = await copyTodos($)
                  if (message.length > 0) $.ui.toast(message)
                },
                true,
              )}
            {press('todo:refresh', t.reread, () => readTodos($), true)}
          </Box>
        )}
      </Box>
    ),
  ]
}
