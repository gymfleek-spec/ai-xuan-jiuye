export const RPG_DIALOGUE = Object.freeze({
  version: '0.27.0-plan-a-rpg-spec',
  intro: Object.freeze({
    watched: Object.freeze({
      jiuye: Object.freeze({
        speaker: 'jiuye',
        text: '唔使諗咁多，揀一樣先。'
      })
    }),
    fallback: Object.freeze({
      xuan: Object.freeze({
        speaker: 'xuan',
        text: '最近有咩事，令你最放唔低？'
      })
    }),
    jiuye: Object.freeze({
      speaker: 'jiuye',
      text: '唔使諗咁多，揀一樣先。'
    })
  }),
  topics: Object.freeze([
    Object.freeze({
      id: 'career',
      label: '事業',
      focusPalace: '官祿',
      situations: Object.freeze([
        Object.freeze({
          id: 'career_fit',
          label: '而家間公司，唔知仲啱唔啱自己',
          empathyReply: '最消耗人唔係辛苦，係唔知值唔值得再撐。'
        }),
        Object.freeze({
          id: 'career_lost',
          label: '返工似部機器，越做越迷失',
          empathyReply: '你唔係懶，係呢個位磨走咗你嘅心氣。'
        }),
        Object.freeze({
          id: 'career_people',
          label: '同老細同事唔夾，返工好大壓力',
          empathyReply: '做嘢辛苦頂得住，日日防住身邊人先最攰。'
        })
      ]),
      followUpPrompt: '你而家最貼近邊種諗法？',
      followUps: Object.freeze([
        Object.freeze({
          id: 'career_change',
          label: '好想轉變，但驚揀錯越行越差',
          reply: '睇唔清前面係順風定逆風，自然唔敢亂郁。'
        }),
        Object.freeze({
          id: 'career_hold',
          label: '想再撐多陣，但怕白費時間',
          reply: '未到收成期就硬撐，只會越守越攰。'
        }),
        Object.freeze({
          id: 'career_confused',
          label: '個腦好亂，留定走都未諗清',
          reply: '喺局入面兜圈點諗都係死結，要跳出嚟睇。'
        })
      ]),
      bridge: Object.freeze({
        xuanBubble: '唔係唔夠努力，係時運未夾。不如起卦睇勢？',
        jiuyeBubble: '留稱呼同時辰，睇清官祿底牌！',
        ctaLabel: '好，請玄起卦 ›'
      })
    }),
    Object.freeze({
      id: 'family',
      label: '家庭',
      focusPalace: '田宅',
      situations: Object.freeze([
        Object.freeze({
          id: 'family_friction',
          label: '成日為小事拗，返屋企仲攰',
          empathyReply: '屋企本應唞氣，返到去仲要步步為營點頂？'
        }),
        Object.freeze({
          id: 'family_burden',
          label: '屋企大細事都要我頂，好大壓力',
          empathyReply: '你扛晒所有嘢，反而冇人問過你攰唔攰。'
        }),
        Object.freeze({
          id: 'family_distance',
          label: '同屋企人難溝通，好似隔咗道牆',
          empathyReply: '唔係冇心關心，係講親都唔啱頻率。'
        })
      ]),
      followUpPrompt: '面對屋企呢個結，你點諗？',
      followUps: Object.freeze([
        Object.freeze({
          id: 'family_boundary',
          label: '想劃界線顧自己，但怕傷感情',
          reply: '你唔係自私，只係怕講真話收唔到科。'
        }),
        Object.freeze({
          id: 'family_endure',
          label: '一直忍讓息事寧人，忍到好攰',
          reply: '單靠退讓換返嚟嘅平靜，遲早會爆。'
        }),
        Object.freeze({
          id: 'family_unsure',
          label: '唔知再介入好，定放手由佢哋',
          reply: '太近會受傷，太遠又放唔低，要睇清界線。'
        })
      ]),
      bridge: Object.freeze({
        xuanBubble: '家事唔係分對錯，係運勢節奏唔同。起卦睇清？',
        jiuyeBubble: '留稱呼同時辰，睇清田宅宮先！',
        ctaLabel: '好，請玄起卦 ›'
      })
    }),
    Object.freeze({
      id: 'love',
      label: '愛情',
      focusPalace: '夫妻',
      situations: Object.freeze([
        Object.freeze({
          id: 'love_stuck',
          label: '段關係拖咗好耐，唔知仲等唔等',
          empathyReply: '最折磨唔係分開，係睇唔到對方行唔行前。'
        }),
        Object.freeze({
          id: 'love_cold',
          label: '越嚟越少話題，覺得對方唔明我',
          empathyReply: '明明喺埋一齊，心入面反而比單身更孤單。'
        }),
        Object.freeze({
          id: 'love_single',
          label: '單身好耐，唔知未遇到定我問題',
          empathyReply: '唔係你唔好，有時真係未行到桃花節奏。'
        })
      ]),
      followUpPrompt: '感情呢關，你心底點諗？',
      followUps: Object.freeze([
        Object.freeze({
          id: 'love_letgo',
          label: '想狠心放手，但怕以後會後悔',
          reply: '放手最難唔係唔愛，係怕錯過修補機會。'
        }),
        Object.freeze({
          id: 'love_try',
          label: '想再俾多次機會，但驚重蹈覆轍',
          reply: '俾機會唔緊要，最緊要睇清會唔會再消耗。'
        }),
        Object.freeze({
          id: 'love_lost',
          label: '心好亂，唔知佢啱唔啱定我諗多',
          reply: '喺局入面單靠估心意，只會越估越不安。'
        })
      ]),
      bridge: Object.freeze({
        xuanBubble: '感情唔止講感覺，仲講桃花時運。起卦睇清？',
        jiuyeBubble: '留稱呼同時辰，睇清夫妻宮先！',
        ctaLabel: '好，請玄起卦 ›'
      })
    }),
    Object.freeze({
      id: 'wealth',
      label: '財運',
      focusPalace: '財帛',
      situations: Object.freeze([
        Object.freeze({
          id: 'wealth_save',
          label: '好努力搵錢，但月尾總係清袋',
          empathyReply: '冇點亂使都總有突發開支，左手嚟右手去最慌。'
        }),
        Object.freeze({
          id: 'wealth_invest',
          label: '想投資或試副業，但驚一搏就輸',
          empathyReply: '唔郁怕執輸，郁又怕蝕血汗錢，點揀都難。'
        }),
        Object.freeze({
          id: 'wealth_plateau',
          label: '收入卡喺原地好耐，睇唔到突破',
          empathyReply: '做得唔少但回報停住，自然懷疑自己一世係咁。'
        })
      ]),
      followUpPrompt: '面對錢銀，你而家點諗？',
      followUps: Object.freeze([
        Object.freeze({
          id: 'wealth_risk',
          label: '想搏一鋪轉運，但唔知啱唔啱時',
          reply: '行緊守運去硬衝，同落雨唔帶遮冇分別。'
        }),
        Object.freeze({
          id: 'wealth_safe',
          label: '想穩陣守住積蓄，但怕錯過機會',
          reply: '守得住係本事，但要分清幾時先係收成窗。'
        }),
        Object.freeze({
          id: 'wealth_unclear',
          label: '唔知自己啱正財，定有偏財機會',
          reply: '每人搵錢門路唔同，跟人行反而踩中弱項。'
        })
      ]),
      bridge: Object.freeze({
        xuanBubble: '財運講聚財格局同收成期。不如起卦睇攻守？',
        jiuyeBubble: '留稱呼同時辰，睇清財帛宮先！',
        ctaLabel: '好，請玄起卦 ›'
      })
    }),
    Object.freeze({
      id: 'life',
      label: '人生',
      focusPalace: '命宮',
      situations: Object.freeze([
        Object.freeze({
          id: 'life_crossroad',
          label: '企喺人生交叉口，唔知行邊步',
          empathyReply: '行到呢步冇晒標準答案，每條路都有代價。'
        }),
        Object.freeze({
          id: 'life_behind',
          label: '身邊人越行越快，覺得自己落後',
          empathyReply: '攞人哋個時間表逼自己，只會越行越慌。'
        }),
        Object.freeze({
          id: 'life_empty',
          label: '生活看似正常，但總覺唔係想要',
          empathyReply: '冇出大事但日日空落落，呢種迷惘最難講。'
        })
      ]),
      followUpPrompt: '行到呢步，你最想點？',
      followUps: Object.freeze([
        Object.freeze({
          id: 'life_direction',
          label: '想搵返啱自己嘅方向，唔再盲衝',
          reply: '方向啱行得慢都唔怕，最怕錯方向越行越遠。'
        }),
        Object.freeze({
          id: 'life_confirm',
          label: '心入面有少少傾向，但唔敢拍板',
          reply: '你唔係冇主見，只係想確認直覺冇睇錯勢。'
        }),
        Object.freeze({
          id: 'life_reset',
          label: '成個人生好亂，想搵起點重整',
          reply: '唔使一次改晒，先睇清本命底色就行得順。'
        })
      ]),
      bridge: Object.freeze({
        xuanBubble: '十年一大運，迷惘多數係轉彎位。起卦睇勢？',
        jiuyeBubble: '留稱呼同時辰，開命宮睇全局！',
        ctaLabel: '好，請玄起卦 ›'
      })
    })
  ])
});

export function getRpgTopic(key) {
  return RPG_DIALOGUE.topics.find(t => t.focusPalace === key || t.id === key) || null;
}

export function getRpgSituation(topic, situationId) {
  return topic?.situations.find(s => s.id === situationId) || null;
}

export function getRpgFollowUp(topic, followUpId) {
  return topic?.followUps.find(f => f.id === followUpId) || null;
}
