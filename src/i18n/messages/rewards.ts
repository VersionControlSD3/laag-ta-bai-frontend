import { defineMessages } from '../types'

export const rewards = defineMessages(
  {
    // Mastery entry point card
    eyebrow: (xp: string) => `Partner rewards · ${xp} XP`,
    ctaTitle: 'Scan Store QR',
    ctaSubtitle: 'Convert XP into partner store discounts',
    ctaAction: 'Scan',

    // 38b · Partner QR Scanner (/mastery/redeem)
    scannerTitle: 'Partner QR Scan',
    backToMastery: 'Back to Mastery',
    qrModeBadge: 'Partner QR Mode',
    viewfinderLabel: 'Partner QR code viewfinder',
    liveCameraLabel: 'Live QR camera viewfinder',
    toggleFlash: 'Toggle flash',
    flashOn: 'Flash on',
    flashOff: 'Flash off',
    pointHint: "Point at a partner store's Laag ta bAI QR standee",
    cameraRationaleTitle: 'Scan a partner store QR code',
    cameraRationaleBody: 'Allow camera access to scan QR codes at Cebu partner shops and convert your XP into instant discounts.',
    startCamera: 'Start QR scanner',
    cameraUnavailable: 'Built-in camera unavailable — enter the partner store code below.',
    invalidQr: "That QR code isn't a Laag ta bAI partner store code. Try another code or enter it manually.",
    rateEyebrow: 'XP → Partner Discounts',
    rateHeadline: 'Spend XP at Cebu partner shops',
    rateSubcopy: 'Instant 15-minute cashier voucher · Never lowers your rank',
    enterCodeManually: 'Enter store code manually',
    manualTitle: 'Enter store code or QR link',
    manualPlaceholder: 'e.g. Jh6K3TSQebJOJy5W',
    manualSubmit: 'Find store',
    manualCancel: 'Cancel',
    manualInvalid: 'Enter a valid partner store code (8–64 characters) or partner link.',

    // 38c · Partner Redeem & Voucher (/partner/:qrToken)
    redeemTitle: 'Redeem XP Discount',
    backToScanner: 'Back to QR scanner',
    qrVerified: 'QR Verified',
    chooseTier: 'Choose Discount Offer',
    xpAvailable: (xp: string) => `${xp} XP available`,
    signInPromptTitle: 'Sign in to redeem XP',
    signInPromptBody: 'Sign in to see your spendable XP balance and claim discounts at this partner store.',
    noOffers: 'No active offers at this partner store right now.',
    redeemedToday: 'Redeemed today',
    needsMoreXp: (xp: string) => `Needs ${xp} more XP`,
    remainingAfter: 'Remaining balance after claim',
    rankSafeNote: 'Your lifetime rank and level are never lowered when spending XP.',
    claimButton: (xp: string, offerTitle: string) => `Convert ${xp} XP & Claim ${offerTitle}`,
    claiming: 'Issuing voucher…',
    storeNotFoundTitle: 'Partner store not found',
    storeNotFoundBody: 'This QR code is invalid or no longer active. Ask the cashier for a valid Laag ta bAI QR standee.',
    scanAnotherQr: 'Scan another QR',
    loadFailedTitle: "Couldn't load partner offers",

    // Location & error feedback
    locationRequiredNotice: (meters: number) =>
      `You must be within ${meters} m of this store to redeem. Share your location to verify.`,
    shareLocation: 'Share location',
    locating: 'Checking location…',
    locationReady: 'Location ready for store verification',
    errors: {
      locationRequired: 'Share your location so we can verify you are at this partner store.',
      tooFar: (distanceMeters?: number, maxDistanceMeters?: number) =>
        distanceMeters !== undefined && maxDistanceMeters !== undefined
          ? `You are about ${distanceMeters} m away. Move within ${maxDistanceMeters} m of the store to redeem.`
          : 'You are too far from this partner store to redeem right now.',
      insufficientXp: 'You do not have enough spendable XP for this offer yet.',
      alreadyRedeemedToday: 'You already redeemed this offer today. Come back tomorrow!',
      notFound: 'This partner store or offer is no longer available.',
      generic: "Couldn't complete redemption. Please try again.",
    },

    // Active cashier voucher card
    activeVoucherEyebrow: 'Active voucher · Show cashier',
    expiredVoucherEyebrow: 'Voucher expired',
    timeLeft: (mmss: string) => `${mmss} left`,
    expired: 'Expired',
    voucherInstruction: (storeName: string, xp: string) =>
      `Present this voucher code at ${storeName} checkout. Single use · ${xp} XP redeemed.`,
    otherActiveVouchers: 'Your active vouchers',
  },
  {
    // Mastery entry point card
    eyebrow: (xp: string) => `Mga ganti sa partner · ${xp} XP`,
    ctaTitle: 'I-scan ang Store QR',
    ctaSubtitle: 'Baylo og XP para sa diskwento sa partner store',
    ctaAction: 'I-scan',

    // 38b · Partner QR Scanner (/mastery/redeem)
    scannerTitle: 'Partner QR Scan',
    backToMastery: 'Balik sa Kahanas',
    qrModeBadge: 'Partner QR Mode',
    viewfinderLabel: 'Partner QR code viewfinder',
    liveCameraLabel: 'Live nga QR camera viewfinder',
    toggleFlash: 'I-on o i-off ang flash',
    flashOn: 'Naka-on ang flash',
    flashOff: 'Naka-off ang flash',
    pointHint: 'Itudlo sa Laag ta bAI QR standee sa partner store',
    cameraRationaleTitle: 'I-scan ang QR code sa partner store',
    cameraRationaleBody:
      'Tugoti ang access sa camera aron maka-scan og QR code sa mga partner shop sa Sugbo ug makabaylo sa imong XP og diskwento.',
    startCamera: 'Sugdi ang QR scanner',
    cameraUnavailable: 'Walay built-in nga camera — isulod ang code sa tindahan sa ubos.',
    invalidQr: 'Dili kana Laag ta bAI partner store QR code. Sulayi ang lain o isulod og mano-mano.',
    rateEyebrow: 'XP → Diskwento sa Partner',
    rateHeadline: 'Gamita ang XP sa mga partner shop sa Sugbo',
    rateSubcopy: '15-minutos nga voucher para sa cashier · Dili mokunhod ang imong ranggo',
    enterCodeManually: 'Isulod ang store code og mano-mano',
    manualTitle: 'Isulod ang store code o QR link',
    manualPlaceholder: 'pananglitan: Jh6K3TSQebJOJy5W',
    manualSubmit: 'Pangitaa ang tindahan',
    manualCancel: 'Kanselahon',
    manualInvalid: 'Isulod ang balido nga partner store code (8–64 ka karakter) o partner link.',

    // 38c · Partner Redeem & Voucher (/partner/:qrToken)
    redeemTitle: 'I-redeem ang XP Diskwento',
    backToScanner: 'Balik sa QR scanner',
    qrVerified: 'Na-verify ang QR',
    chooseTier: 'Pilia ang Diskwento',
    xpAvailable: (xp: string) => `${xp} XP ang magamit`,
    signInPromptTitle: 'Mag-sign in aron maka-redeem og XP',
    signInPromptBody: 'Mag-sign in aron makita ang imong magamit nga XP ug makuha ang diskwento niining partner store.',
    noOffers: 'Walay aktibong diskwento niining partner store karon.',
    redeemedToday: 'Na-redeem na karong adlawa',
    needsMoreXp: (xp: string) => `Nagkinahanglan pa og ${xp} XP`,
    remainingAfter: 'Nahabilin nga balanse human ma-claim',
    rankSafeNote: 'Ang imong ranggo ug level dili gayud mokunhod kung mogasto og XP.',
    claimButton: (xp: string, offerTitle: string) => `Bayloa ang ${xp} XP & Kuhaa: ${offerTitle}`,
    claiming: 'Nag-andam sa voucher…',
    storeNotFoundTitle: 'Wala makit-i ang partner store',
    storeNotFoundBody:
      'Dili balido o wala na nag-aktibo kini nga QR code. Pangayo sa cashier og balido nga Laag ta bAI QR standee.',
    scanAnotherQr: 'I-scan ang laing QR',
    loadFailedTitle: 'Wala ma-load ang mga offer sa partner',

    // Location & error feedback
    locationRequiredNotice: (meters: number) =>
      `Kinahanglan naa ka sulod sa ${meters} m gikan niining tindahan aron maka-redeem. Ipaambit ang imong lokasyon.`,
    shareLocation: 'Ipaambit ang lokasyon',
    locating: 'Gisusi ang lokasyon…',
    locationReady: 'Andam na ang lokasyon para sa pag-verify sa tindahan',
    errors: {
      locationRequired: 'Ipaambit ang imong lokasyon aron ma-verify nga naa ka sa partner store.',
      tooFar: (distanceMeters?: number, maxDistanceMeters?: number) =>
        distanceMeters !== undefined && maxDistanceMeters !== undefined
          ? `Mga ${distanceMeters} m ang imong gilay-on. Duol sulod sa ${maxDistanceMeters} m sa tindahan aron maka-redeem.`
          : 'Layo ra kaayo ka sa partner store aron maka-redeem karon.',
      insufficientXp: 'Wala pa kay igong magamit nga XP para niining diskwento.',
      alreadyRedeemedToday: 'Na-redeem na nimo kini nga diskwento karong adlawa. Balik ugma!',
      notFound: 'Wala na kini nga partner store o diskwento.',
      generic: 'Wala mahuman ang pag-redeem. Palihog sulayi pag-usab.',
    },

    // Active cashier voucher card
    activeVoucherEyebrow: 'Aktibong voucher · Ipakita sa cashier',
    expiredVoucherEyebrow: 'Nag-expire na ang voucher',
    timeLeft: (mmss: string) => `${mmss} ang nahabilin`,
    expired: 'Nag-expire na',
    voucherInstruction: (storeName: string, xp: string) =>
      `Ipakita kini nga voucher code sa checkout sa ${storeName}. Kausa ra magamit · ${xp} XP ang gigamit.`,
    otherActiveVouchers: 'Imong mga aktibong voucher',
  },
)
