declare namespace ServiceSequences {
  type GetSequenceParams = SequenceId;
  type GetSequenceResponse = EmojiSequence;

  type CreateSequenceParams = {
    tel: string;
  };
  type CreateSequenceResponse = EmojiSequence;

  type VerifySequenceParams = SequenceId & {
    emojis: string;
  };
  type VerifySequenceResponse = {
    callback_url: string;
  };

  type SequenceId = {
    sequence_id: string;
  };

  type EmojiSequence = {
    sequence_id: string;
    sequence: string;
    attempts: number;
    attempts_remaining: number;
    tel: string;
    status: 'PENDING' | 'COMPLETED' | 'FAILED';
  };

  type Error = {
    code: string;
    status: string;
    message: string;
  };
}
