import { router, useLocalSearchParams } from 'expo-router'
import { useRef, useState } from 'react'
import { FlatList, KeyboardAvoidingView, Platform, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useConversations, useMessages, useSendMessage } from '@/api/hooks'
import type { ChatMessage } from '@/api/types'
import { PaperPlaneIcon } from '@/components/icons'
import { Photo } from '@/components/Photo'
import { BackButton, Loading, Tap, TopBar } from '@/components/ui'
import { createStyles, Txt, useTheme } from '@/design-system'
import { strings } from '@/i18n'

/** Conversation (mock-only). The tab bar is hidden here, as in the mockups. */
export default function Conversation() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const s = useStyles()
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  const conversations = useConversations()
  const messages = useMessages(id)
  const send = useSendMessage(id)
  const [draft, setDraft] = useState('')
  const list = useRef<FlatList<ChatMessage>>(null)
  const conversation = conversations.data?.find(c => c.id === id)
  const unreadElsewhere = (conversations.data ?? []).filter(c => c.id !== id).reduce((n, c) => n + c.unread, 0)

  const submit = () => {
    const text = draft.trim()
    if (!text) return
    setDraft('')
    send.mutate(text)
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.bg }}>
      <TopBar style={{ alignItems: 'center', gap: 8, paddingLeft: 14, paddingRight: 24, paddingBottom: 0 }}>
        <BackButton onPress={() => router.back()} label={unreadElsewhere ? `‹ ${unreadElsewhere}` : '‹'} />
        <Photo uri={conversation?.image_url} style={{ width: 38, height: 38, borderRadius: 19 }} />
        <Txt size={15} weight="700" color="accent" accessibilityRole="header">{conversation?.title}</Txt>
      </TopBar>
      {!messages.data ? <Loading /> : (
        <FlatList
          ref={list}
          data={messages.data}
          keyExtractor={m => m.id}
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', paddingVertical: 16, paddingHorizontal: 14, gap: 10 }}
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
          renderItem={({ item: m }) => (
            <View style={[s.bubble, m.from_me ? s.mine : s.theirs]}>
              <Txt size={12.5} color={m.from_me ? 'text' : 'onBubble'}>{m.text}</Txt>
            </View>
          )}
        />
      )}
      <View style={[s.composer, { paddingBottom: Math.max(12, insets.bottom) }]}>
        <Txt size={28} style={{ color: colors.textMuted, lineHeight: 34 }} accessible={false}>+</Txt>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={submit}
          returnKeyType="send"
          placeholder={strings.chat.placeholder}
          placeholderTextColor={colors.textMuted}
          accessibilityLabel={strings.chat.placeholder}
          style={s.input}
        />
        <Tap onPress={submit} accessibilityLabel={strings.chat.send} disabled={!draft.trim()}>
          <PaperPlaneIcon color={colors.accent} />
        </Tap>
      </View>
    </KeyboardAvoidingView>
  )
}

const useStyles = createStyles(c => ({
  bubble: { maxWidth: '75%', paddingVertical: 10, paddingHorizontal: 14, borderRadius: 18 },
  mine: { alignSelf: 'flex-end', backgroundColor: c.surface, borderBottomRightRadius: 4 },
  theirs: { alignSelf: 'flex-start', backgroundColor: c.bubble, borderBottomLeftRadius: 4 },
  composer: { backgroundColor: c.bubble, flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 12, paddingHorizontal: 14 },
  input: { flex: 1, backgroundColor: c.surface, borderRadius: 18, height: 36, paddingHorizontal: 16, fontFamily: 'Montserrat_500Medium', fontSize: 13, color: c.text },
}))
