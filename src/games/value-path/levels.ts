/**
 * 收益之路的预生成关卡：数值正负混合，路径由离线穷举校验为最优。
 * 这里保留多套题，进入游戏时随机抽取一套。
 */
export interface LevelTemplate {
  size: 4 | 5 | 6;
  start: { row: number; col: number };
  end: { row: number; col: number };
  values: number[][];
  solution: Array<{ row: number; col: number }>;
  optimalScore: number;
}

export const LEVEL_BANK: Record<4 | 5 | 6, LevelTemplate[]> = {
  "4": [
    {
      "size": 4,
      "start": {
        "row": 2,
        "col": 1
      },
      "end": {
        "row": 3,
        "col": 2
      },
      "values": [
        [
          -4,
          -8,
          -2,
          -6
        ],
        [
          -1,
          2,
          4,
          1
        ],
        [
          3,
          0,
          -9,
          6
        ],
        [
          -7,
          -6,
          0,
          8
        ]
      ],
      "solution": [
        {
          "row": 2,
          "col": 1
        },
        {
          "row": 2,
          "col": 0
        },
        {
          "row": 1,
          "col": 0
        },
        {
          "row": 1,
          "col": 1
        },
        {
          "row": 1,
          "col": 2
        },
        {
          "row": 1,
          "col": 3
        },
        {
          "row": 2,
          "col": 3
        },
        {
          "row": 3,
          "col": 3
        },
        {
          "row": 3,
          "col": 2
        }
      ],
      "optimalScore": 23
    },
    {
      "size": 4,
      "start": {
        "row": 3,
        "col": 3
      },
      "end": {
        "row": 3,
        "col": 0
      },
      "values": [
        [
          7,
          -3,
          -4,
          7
        ],
        [
          -4,
          3,
          7,
          2
        ],
        [
          -3,
          -9,
          -9,
          2
        ],
        [
          0,
          -7,
          3,
          0
        ]
      ],
      "solution": [
        {
          "row": 3,
          "col": 3
        },
        {
          "row": 2,
          "col": 3
        },
        {
          "row": 1,
          "col": 3
        },
        {
          "row": 0,
          "col": 3
        },
        {
          "row": 0,
          "col": 2
        },
        {
          "row": 1,
          "col": 2
        },
        {
          "row": 1,
          "col": 1
        },
        {
          "row": 0,
          "col": 1
        },
        {
          "row": 0,
          "col": 0
        },
        {
          "row": 1,
          "col": 0
        },
        {
          "row": 2,
          "col": 0
        },
        {
          "row": 3,
          "col": 0
        }
      ],
      "optimalScore": 14
    },
    {
      "size": 4,
      "start": {
        "row": 2,
        "col": 2
      },
      "end": {
        "row": 2,
        "col": 3
      },
      "values": [
        [
          -1,
          2,
          -6,
          -5
        ],
        [
          -8,
          4,
          7,
          -5
        ],
        [
          8,
          -6,
          0,
          0
        ],
        [
          -5,
          7,
          6,
          3
        ]
      ],
      "solution": [
        {
          "row": 2,
          "col": 2
        },
        {
          "row": 1,
          "col": 2
        },
        {
          "row": 1,
          "col": 1
        },
        {
          "row": 2,
          "col": 1
        },
        {
          "row": 2,
          "col": 0
        },
        {
          "row": 3,
          "col": 0
        },
        {
          "row": 3,
          "col": 1
        },
        {
          "row": 3,
          "col": 2
        },
        {
          "row": 3,
          "col": 3
        },
        {
          "row": 2,
          "col": 3
        }
      ],
      "optimalScore": 24
    },
    {
      "size": 4,
      "start": {
        "row": 3,
        "col": 1
      },
      "end": {
        "row": 2,
        "col": 0
      },
      "values": [
        [
          3,
          -3,
          -3,
          1
        ],
        [
          -1,
          -2,
          -2,
          1
        ],
        [
          0,
          5,
          2,
          8
        ],
        [
          5,
          0,
          -6,
          -8
        ]
      ],
      "solution": [
        {
          "row": 3,
          "col": 1
        },
        {
          "row": 2,
          "col": 1
        },
        {
          "row": 2,
          "col": 2
        },
        {
          "row": 2,
          "col": 3
        },
        {
          "row": 1,
          "col": 3
        },
        {
          "row": 0,
          "col": 3
        },
        {
          "row": 0,
          "col": 2
        },
        {
          "row": 0,
          "col": 1
        },
        {
          "row": 0,
          "col": 0
        },
        {
          "row": 1,
          "col": 0
        },
        {
          "row": 2,
          "col": 0
        }
      ],
      "optimalScore": 13
    },
    {
      "size": 4,
      "start": {
        "row": 2,
        "col": 1
      },
      "end": {
        "row": 1,
        "col": 0
      },
      "values": [
        [
          -2,
          3,
          7,
          -9
        ],
        [
          0,
          -3,
          -2,
          8
        ],
        [
          1,
          0,
          -7,
          -9
        ],
        [
          4,
          9,
          5,
          -4
        ]
      ],
      "solution": [
        {
          "row": 2,
          "col": 1
        },
        {
          "row": 2,
          "col": 0
        },
        {
          "row": 3,
          "col": 0
        },
        {
          "row": 3,
          "col": 1
        },
        {
          "row": 3,
          "col": 2
        },
        {
          "row": 3,
          "col": 3
        },
        {
          "row": 2,
          "col": 3
        },
        {
          "row": 1,
          "col": 3
        },
        {
          "row": 1,
          "col": 2
        },
        {
          "row": 0,
          "col": 2
        },
        {
          "row": 0,
          "col": 1
        },
        {
          "row": 0,
          "col": 0
        },
        {
          "row": 1,
          "col": 0
        }
      ],
      "optimalScore": 20
    },
    {
      "size": 4,
      "start": {
        "row": 1,
        "col": 2
      },
      "end": {
        "row": 2,
        "col": 1
      },
      "values": [
        [
          -8,
          -7,
          -4,
          -2
        ],
        [
          3,
          5,
          0,
          -5
        ],
        [
          8,
          0,
          -7,
          4
        ],
        [
          -8,
          7,
          -4,
          8
        ]
      ],
      "solution": [
        {
          "row": 1,
          "col": 2
        },
        {
          "row": 1,
          "col": 3
        },
        {
          "row": 2,
          "col": 3
        },
        {
          "row": 3,
          "col": 3
        },
        {
          "row": 3,
          "col": 2
        },
        {
          "row": 3,
          "col": 1
        },
        {
          "row": 3,
          "col": 0
        },
        {
          "row": 2,
          "col": 0
        },
        {
          "row": 1,
          "col": 0
        },
        {
          "row": 1,
          "col": 1
        },
        {
          "row": 2,
          "col": 1
        }
      ],
      "optimalScore": 18
    },
    {
      "size": 4,
      "start": {
        "row": 0,
        "col": 0
      },
      "end": {
        "row": 2,
        "col": 3
      },
      "values": [
        [
          0,
          5,
          8,
          -2
        ],
        [
          7,
          3,
          -1,
          -4
        ],
        [
          -8,
          -4,
          2,
          0
        ],
        [
          -5,
          -7,
          -6,
          8
        ]
      ],
      "solution": [
        {
          "row": 0,
          "col": 0
        },
        {
          "row": 1,
          "col": 0
        },
        {
          "row": 1,
          "col": 1
        },
        {
          "row": 0,
          "col": 1
        },
        {
          "row": 0,
          "col": 2
        },
        {
          "row": 1,
          "col": 2
        },
        {
          "row": 2,
          "col": 2
        },
        {
          "row": 3,
          "col": 2
        },
        {
          "row": 3,
          "col": 3
        },
        {
          "row": 2,
          "col": 3
        }
      ],
      "optimalScore": 26
    },
    {
      "size": 4,
      "start": {
        "row": 2,
        "col": 1
      },
      "end": {
        "row": 0,
        "col": 2
      },
      "values": [
        [
          -1,
          -8,
          0,
          8
        ],
        [
          -4,
          3,
          4,
          8
        ],
        [
          5,
          0,
          -1,
          4
        ],
        [
          -8,
          -3,
          -2,
          -2
        ]
      ],
      "solution": [
        {
          "row": 2,
          "col": 1
        },
        {
          "row": 2,
          "col": 0
        },
        {
          "row": 1,
          "col": 0
        },
        {
          "row": 1,
          "col": 1
        },
        {
          "row": 1,
          "col": 2
        },
        {
          "row": 2,
          "col": 2
        },
        {
          "row": 2,
          "col": 3
        },
        {
          "row": 1,
          "col": 3
        },
        {
          "row": 0,
          "col": 3
        },
        {
          "row": 0,
          "col": 2
        }
      ],
      "optimalScore": 27
    }
  ],
  "5": [
    {
      "size": 5,
      "start": {
        "row": 2,
        "col": 4
      },
      "end": {
        "row": 1,
        "col": 2
      },
      "values": [
        [
          4,
          -8,
          -2,
          8,
          1
        ],
        [
          3,
          8,
          0,
          4,
          -4
        ],
        [
          8,
          5,
          -1,
          4,
          0
        ],
        [
          8,
          -6,
          -5,
          -1,
          -8
        ],
        [
          -9,
          -6,
          -3,
          -3,
          -6
        ]
      ],
      "solution": [
        {
          "row": 2,
          "col": 4
        },
        {
          "row": 1,
          "col": 4
        },
        {
          "row": 0,
          "col": 4
        },
        {
          "row": 0,
          "col": 3
        },
        {
          "row": 1,
          "col": 3
        },
        {
          "row": 2,
          "col": 3
        },
        {
          "row": 2,
          "col": 2
        },
        {
          "row": 2,
          "col": 1
        },
        {
          "row": 3,
          "col": 1
        },
        {
          "row": 3,
          "col": 0
        },
        {
          "row": 2,
          "col": 0
        },
        {
          "row": 1,
          "col": 0
        },
        {
          "row": 1,
          "col": 1
        },
        {
          "row": 1,
          "col": 2
        }
      ],
      "optimalScore": 38
    },
    {
      "size": 5,
      "start": {
        "row": 1,
        "col": 1
      },
      "end": {
        "row": 3,
        "col": 4
      },
      "values": [
        [
          3,
          -9,
          9,
          7,
          -5
        ],
        [
          -2,
          0,
          8,
          4,
          -8
        ],
        [
          5,
          -3,
          9,
          3,
          -3
        ],
        [
          -4,
          2,
          1,
          9,
          0
        ],
        [
          -5,
          -2,
          -9,
          -3,
          -6
        ]
      ],
      "solution": [
        {
          "row": 1,
          "col": 1
        },
        {
          "row": 1,
          "col": 0
        },
        {
          "row": 2,
          "col": 0
        },
        {
          "row": 2,
          "col": 1
        },
        {
          "row": 3,
          "col": 1
        },
        {
          "row": 3,
          "col": 2
        },
        {
          "row": 2,
          "col": 2
        },
        {
          "row": 1,
          "col": 2
        },
        {
          "row": 0,
          "col": 2
        },
        {
          "row": 0,
          "col": 3
        },
        {
          "row": 1,
          "col": 3
        },
        {
          "row": 2,
          "col": 3
        },
        {
          "row": 3,
          "col": 3
        },
        {
          "row": 3,
          "col": 4
        }
      ],
      "optimalScore": 52
    },
    {
      "size": 5,
      "start": {
        "row": 0,
        "col": 0
      },
      "end": {
        "row": 0,
        "col": 3
      },
      "values": [
        [
          0,
          7,
          5,
          0,
          -7
        ],
        [
          -4,
          -3,
          8,
          -9,
          -5
        ],
        [
          3,
          2,
          -5,
          -5,
          -9
        ],
        [
          -2,
          -3,
          4,
          7,
          7
        ],
        [
          2,
          -9,
          -1,
          -7,
          5
        ]
      ],
      "solution": [
        {
          "row": 0,
          "col": 0
        },
        {
          "row": 0,
          "col": 1
        },
        {
          "row": 1,
          "col": 1
        },
        {
          "row": 2,
          "col": 1
        },
        {
          "row": 2,
          "col": 0
        },
        {
          "row": 3,
          "col": 0
        },
        {
          "row": 4,
          "col": 0
        },
        {
          "row": 4,
          "col": 1
        },
        {
          "row": 4,
          "col": 2
        },
        {
          "row": 4,
          "col": 3
        },
        {
          "row": 4,
          "col": 4
        },
        {
          "row": 3,
          "col": 4
        },
        {
          "row": 3,
          "col": 3
        },
        {
          "row": 3,
          "col": 2
        },
        {
          "row": 2,
          "col": 2
        },
        {
          "row": 1,
          "col": 2
        },
        {
          "row": 0,
          "col": 2
        },
        {
          "row": 0,
          "col": 3
        }
      ],
      "optimalScore": 23
    },
    {
      "size": 5,
      "start": {
        "row": 4,
        "col": 2
      },
      "end": {
        "row": 3,
        "col": 2
      },
      "values": [
        [
          7,
          5,
          9,
          -3,
          -3
        ],
        [
          -6,
          6,
          -9,
          3,
          -1
        ],
        [
          2,
          5,
          9,
          -2,
          8
        ],
        [
          4,
          9,
          0,
          5,
          -6
        ],
        [
          9,
          -2,
          0,
          -1,
          -5
        ]
      ],
      "solution": [
        {
          "row": 4,
          "col": 2
        },
        {
          "row": 4,
          "col": 3
        },
        {
          "row": 3,
          "col": 3
        },
        {
          "row": 2,
          "col": 3
        },
        {
          "row": 2,
          "col": 4
        },
        {
          "row": 1,
          "col": 4
        },
        {
          "row": 1,
          "col": 3
        },
        {
          "row": 0,
          "col": 3
        },
        {
          "row": 0,
          "col": 2
        },
        {
          "row": 0,
          "col": 1
        },
        {
          "row": 0,
          "col": 0
        },
        {
          "row": 1,
          "col": 0
        },
        {
          "row": 2,
          "col": 0
        },
        {
          "row": 3,
          "col": 0
        },
        {
          "row": 4,
          "col": 0
        },
        {
          "row": 4,
          "col": 1
        },
        {
          "row": 3,
          "col": 1
        },
        {
          "row": 2,
          "col": 1
        },
        {
          "row": 2,
          "col": 2
        },
        {
          "row": 3,
          "col": 2
        }
      ],
      "optimalScore": 60
    },
    {
      "size": 5,
      "start": {
        "row": 3,
        "col": 0
      },
      "end": {
        "row": 1,
        "col": 0
      },
      "values": [
        [
          6,
          2,
          5,
          -5,
          5
        ],
        [
          0,
          2,
          7,
          6,
          -7
        ],
        [
          5,
          -5,
          -9,
          -6,
          -8
        ],
        [
          0,
          3,
          -1,
          -9,
          1
        ],
        [
          -4,
          -9,
          2,
          4,
          5
        ]
      ],
      "solution": [
        {
          "row": 3,
          "col": 0
        },
        {
          "row": 2,
          "col": 0
        },
        {
          "row": 2,
          "col": 1
        },
        {
          "row": 3,
          "col": 1
        },
        {
          "row": 3,
          "col": 2
        },
        {
          "row": 4,
          "col": 2
        },
        {
          "row": 4,
          "col": 3
        },
        {
          "row": 4,
          "col": 4
        },
        {
          "row": 3,
          "col": 4
        },
        {
          "row": 2,
          "col": 4
        },
        {
          "row": 2,
          "col": 3
        },
        {
          "row": 1,
          "col": 3
        },
        {
          "row": 1,
          "col": 2
        },
        {
          "row": 0,
          "col": 2
        },
        {
          "row": 0,
          "col": 1
        },
        {
          "row": 0,
          "col": 0
        },
        {
          "row": 1,
          "col": 0
        }
      ],
      "optimalScore": 26
    },
    {
      "size": 5,
      "start": {
        "row": 3,
        "col": 0
      },
      "end": {
        "row": 4,
        "col": 3
      },
      "values": [
        [
          -7,
          3,
          -1,
          7,
          5
        ],
        [
          9,
          -3,
          5,
          -2,
          9
        ],
        [
          -8,
          2,
          2,
          2,
          -4
        ],
        [
          0,
          -1,
          -5,
          9,
          3
        ],
        [
          9,
          -4,
          -2,
          0,
          4
        ]
      ],
      "solution": [
        {
          "row": 3,
          "col": 0
        },
        {
          "row": 4,
          "col": 0
        },
        {
          "row": 4,
          "col": 1
        },
        {
          "row": 3,
          "col": 1
        },
        {
          "row": 2,
          "col": 1
        },
        {
          "row": 2,
          "col": 2
        },
        {
          "row": 1,
          "col": 2
        },
        {
          "row": 1,
          "col": 1
        },
        {
          "row": 1,
          "col": 0
        },
        {
          "row": 0,
          "col": 0
        },
        {
          "row": 0,
          "col": 1
        },
        {
          "row": 0,
          "col": 2
        },
        {
          "row": 0,
          "col": 3
        },
        {
          "row": 0,
          "col": 4
        },
        {
          "row": 1,
          "col": 4
        },
        {
          "row": 1,
          "col": 3
        },
        {
          "row": 2,
          "col": 3
        },
        {
          "row": 3,
          "col": 3
        },
        {
          "row": 3,
          "col": 4
        },
        {
          "row": 4,
          "col": 4
        },
        {
          "row": 4,
          "col": 3
        }
      ],
      "optimalScore": 51
    },
    {
      "size": 5,
      "start": {
        "row": 2,
        "col": 2
      },
      "end": {
        "row": 2,
        "col": 0
      },
      "values": [
        [
          8,
          -9,
          4,
          5,
          8
        ],
        [
          6,
          9,
          -6,
          -3,
          -2
        ],
        [
          0,
          -2,
          0,
          -9,
          9
        ],
        [
          4,
          -6,
          -1,
          -4,
          7
        ],
        [
          -1,
          -6,
          9,
          1,
          -4
        ]
      ],
      "solution": [
        {
          "row": 2,
          "col": 2
        },
        {
          "row": 3,
          "col": 2
        },
        {
          "row": 4,
          "col": 2
        },
        {
          "row": 4,
          "col": 3
        },
        {
          "row": 3,
          "col": 3
        },
        {
          "row": 3,
          "col": 4
        },
        {
          "row": 2,
          "col": 4
        },
        {
          "row": 1,
          "col": 4
        },
        {
          "row": 0,
          "col": 4
        },
        {
          "row": 0,
          "col": 3
        },
        {
          "row": 0,
          "col": 2
        },
        {
          "row": 0,
          "col": 1
        },
        {
          "row": 0,
          "col": 0
        },
        {
          "row": 1,
          "col": 0
        },
        {
          "row": 1,
          "col": 1
        },
        {
          "row": 2,
          "col": 1
        },
        {
          "row": 2,
          "col": 0
        }
      ],
      "optimalScore": 48
    },
    {
      "size": 5,
      "start": {
        "row": 3,
        "col": 1
      },
      "end": {
        "row": 2,
        "col": 1
      },
      "values": [
        [
          -2,
          8,
          -8,
          -8,
          -4
        ],
        [
          -9,
          9,
          -5,
          -6,
          9
        ],
        [
          -8,
          0,
          -1,
          2,
          -3
        ],
        [
          7,
          0,
          9,
          6,
          4
        ],
        [
          9,
          -9,
          8,
          -6,
          -6
        ]
      ],
      "solution": [
        {
          "row": 3,
          "col": 1
        },
        {
          "row": 3,
          "col": 0
        },
        {
          "row": 4,
          "col": 0
        },
        {
          "row": 4,
          "col": 1
        },
        {
          "row": 4,
          "col": 2
        },
        {
          "row": 3,
          "col": 2
        },
        {
          "row": 3,
          "col": 3
        },
        {
          "row": 3,
          "col": 4
        },
        {
          "row": 2,
          "col": 4
        },
        {
          "row": 1,
          "col": 4
        },
        {
          "row": 1,
          "col": 3
        },
        {
          "row": 2,
          "col": 3
        },
        {
          "row": 2,
          "col": 2
        },
        {
          "row": 1,
          "col": 2
        },
        {
          "row": 1,
          "col": 1
        },
        {
          "row": 2,
          "col": 1
        }
      ],
      "optimalScore": 39
    }
  ],
  "6": [
    {
      "size": 6,
      "start": {
        "row": 1,
        "col": 5
      },
      "end": {
        "row": 2,
        "col": 4
      },
      "values": [
        [
          -8,
          6,
          -7,
          6,
          -9,
          -5
        ],
        [
          -6,
          -2,
          -9,
          8,
          -7,
          0
        ],
        [
          -6,
          5,
          9,
          -1,
          0,
          -2
        ],
        [
          3,
          1,
          -9,
          -5,
          9,
          1
        ],
        [
          -6,
          1,
          5,
          -1,
          -3,
          -9
        ],
        [
          4,
          -4,
          6,
          -6,
          -4,
          8
        ]
      ],
      "solution": [
        {
          "row": 1,
          "col": 5
        },
        {
          "row": 2,
          "col": 5
        },
        {
          "row": 3,
          "col": 5
        },
        {
          "row": 3,
          "col": 4
        },
        {
          "row": 4,
          "col": 4
        },
        {
          "row": 4,
          "col": 3
        },
        {
          "row": 4,
          "col": 2
        },
        {
          "row": 5,
          "col": 2
        },
        {
          "row": 5,
          "col": 1
        },
        {
          "row": 5,
          "col": 0
        },
        {
          "row": 4,
          "col": 0
        },
        {
          "row": 3,
          "col": 0
        },
        {
          "row": 3,
          "col": 1
        },
        {
          "row": 2,
          "col": 1
        },
        {
          "row": 2,
          "col": 2
        },
        {
          "row": 1,
          "col": 2
        },
        {
          "row": 1,
          "col": 1
        },
        {
          "row": 0,
          "col": 1
        },
        {
          "row": 0,
          "col": 2
        },
        {
          "row": 0,
          "col": 3
        },
        {
          "row": 1,
          "col": 3
        },
        {
          "row": 2,
          "col": 3
        },
        {
          "row": 2,
          "col": 4
        }
      ],
      "optimalScore": 28
    },
    {
      "size": 6,
      "start": {
        "row": 0,
        "col": 5
      },
      "end": {
        "row": 0,
        "col": 0
      },
      "values": [
        [
          0,
          7,
          5,
          9,
          -3,
          0
        ],
        [
          1,
          -8,
          -1,
          -1,
          8,
          2
        ],
        [
          4,
          -9,
          -8,
          -8,
          1,
          -6
        ],
        [
          -3,
          -4,
          6,
          5,
          5,
          3
        ],
        [
          5,
          -8,
          -1,
          6,
          -8,
          -1
        ],
        [
          1,
          -2,
          4,
          8,
          -6,
          -2
        ]
      ],
      "solution": [
        {
          "row": 0,
          "col": 5
        },
        {
          "row": 1,
          "col": 5
        },
        {
          "row": 1,
          "col": 4
        },
        {
          "row": 2,
          "col": 4
        },
        {
          "row": 3,
          "col": 4
        },
        {
          "row": 3,
          "col": 3
        },
        {
          "row": 3,
          "col": 2
        },
        {
          "row": 4,
          "col": 2
        },
        {
          "row": 4,
          "col": 3
        },
        {
          "row": 5,
          "col": 3
        },
        {
          "row": 5,
          "col": 2
        },
        {
          "row": 5,
          "col": 1
        },
        {
          "row": 5,
          "col": 0
        },
        {
          "row": 4,
          "col": 0
        },
        {
          "row": 3,
          "col": 0
        },
        {
          "row": 2,
          "col": 0
        },
        {
          "row": 1,
          "col": 0
        },
        {
          "row": 1,
          "col": 1
        },
        {
          "row": 1,
          "col": 2
        },
        {
          "row": 1,
          "col": 3
        },
        {
          "row": 0,
          "col": 3
        },
        {
          "row": 0,
          "col": 2
        },
        {
          "row": 0,
          "col": 1
        },
        {
          "row": 0,
          "col": 0
        }
      ],
      "optimalScore": 61
    },
    {
      "size": 6,
      "start": {
        "row": 0,
        "col": 4
      },
      "end": {
        "row": 4,
        "col": 1
      },
      "values": [
        [
          -9,
          5,
          -8,
          6,
          0,
          3
        ],
        [
          8,
          -1,
          9,
          -3,
          7,
          9
        ],
        [
          9,
          9,
          -4,
          6,
          5,
          -5
        ],
        [
          -5,
          5,
          -5,
          -7,
          5,
          -7
        ],
        [
          6,
          0,
          4,
          1,
          1,
          -9
        ],
        [
          -4,
          6,
          -3,
          -8,
          -8,
          -9
        ]
      ],
      "solution": [
        {
          "row": 0,
          "col": 4
        },
        {
          "row": 0,
          "col": 5
        },
        {
          "row": 1,
          "col": 5
        },
        {
          "row": 1,
          "col": 4
        },
        {
          "row": 2,
          "col": 4
        },
        {
          "row": 3,
          "col": 4
        },
        {
          "row": 4,
          "col": 4
        },
        {
          "row": 4,
          "col": 3
        },
        {
          "row": 4,
          "col": 2
        },
        {
          "row": 5,
          "col": 2
        },
        {
          "row": 5,
          "col": 1
        },
        {
          "row": 5,
          "col": 0
        },
        {
          "row": 4,
          "col": 0
        },
        {
          "row": 3,
          "col": 0
        },
        {
          "row": 2,
          "col": 0
        },
        {
          "row": 1,
          "col": 0
        },
        {
          "row": 1,
          "col": 1
        },
        {
          "row": 1,
          "col": 2
        },
        {
          "row": 1,
          "col": 3
        },
        {
          "row": 2,
          "col": 3
        },
        {
          "row": 2,
          "col": 2
        },
        {
          "row": 2,
          "col": 1
        },
        {
          "row": 3,
          "col": 1
        },
        {
          "row": 4,
          "col": 1
        }
      ],
      "optimalScore": 73
    },
    {
      "size": 6,
      "start": {
        "row": 4,
        "col": 0
      },
      "end": {
        "row": 2,
        "col": 5
      },
      "values": [
        [
          -6,
          4,
          1,
          -1,
          3,
          -8
        ],
        [
          -4,
          6,
          -7,
          5,
          -5,
          5
        ],
        [
          8,
          7,
          -7,
          -5,
          -3,
          0
        ],
        [
          7,
          9,
          9,
          2,
          -4,
          4
        ],
        [
          0,
          -7,
          -4,
          -4,
          6,
          2
        ],
        [
          5,
          -6,
          1,
          -8,
          -2,
          -9
        ]
      ],
      "solution": [
        {
          "row": 4,
          "col": 0
        },
        {
          "row": 5,
          "col": 0
        },
        {
          "row": 5,
          "col": 1
        },
        {
          "row": 5,
          "col": 2
        },
        {
          "row": 4,
          "col": 2
        },
        {
          "row": 4,
          "col": 3
        },
        {
          "row": 4,
          "col": 4
        },
        {
          "row": 4,
          "col": 5
        },
        {
          "row": 3,
          "col": 5
        },
        {
          "row": 3,
          "col": 4
        },
        {
          "row": 3,
          "col": 3
        },
        {
          "row": 3,
          "col": 2
        },
        {
          "row": 3,
          "col": 1
        },
        {
          "row": 3,
          "col": 0
        },
        {
          "row": 2,
          "col": 0
        },
        {
          "row": 2,
          "col": 1
        },
        {
          "row": 1,
          "col": 1
        },
        {
          "row": 0,
          "col": 1
        },
        {
          "row": 0,
          "col": 2
        },
        {
          "row": 0,
          "col": 3
        },
        {
          "row": 1,
          "col": 3
        },
        {
          "row": 1,
          "col": 4
        },
        {
          "row": 1,
          "col": 5
        },
        {
          "row": 2,
          "col": 5
        }
      ],
      "optimalScore": 57
    },
    {
      "size": 6,
      "start": {
        "row": 2,
        "col": 1
      },
      "end": {
        "row": 5,
        "col": 5
      },
      "values": [
        [
          2,
          -1,
          -1,
          -5,
          -7,
          -7
        ],
        [
          5,
          -4,
          -3,
          -8,
          -1,
          -3
        ],
        [
          6,
          0,
          -5,
          -8,
          4,
          6
        ],
        [
          -4,
          -8,
          -7,
          2,
          -1,
          3
        ],
        [
          9,
          9,
          6,
          7,
          7,
          2
        ],
        [
          -8,
          -9,
          7,
          8,
          8,
          0
        ]
      ],
      "solution": [
        {
          "row": 2,
          "col": 1
        },
        {
          "row": 1,
          "col": 1
        },
        {
          "row": 0,
          "col": 1
        },
        {
          "row": 0,
          "col": 0
        },
        {
          "row": 1,
          "col": 0
        },
        {
          "row": 2,
          "col": 0
        },
        {
          "row": 3,
          "col": 0
        },
        {
          "row": 4,
          "col": 0
        },
        {
          "row": 4,
          "col": 1
        },
        {
          "row": 4,
          "col": 2
        },
        {
          "row": 5,
          "col": 2
        },
        {
          "row": 5,
          "col": 3
        },
        {
          "row": 5,
          "col": 4
        },
        {
          "row": 4,
          "col": 4
        },
        {
          "row": 4,
          "col": 3
        },
        {
          "row": 3,
          "col": 3
        },
        {
          "row": 3,
          "col": 4
        },
        {
          "row": 2,
          "col": 4
        },
        {
          "row": 2,
          "col": 5
        },
        {
          "row": 3,
          "col": 5
        },
        {
          "row": 4,
          "col": 5
        },
        {
          "row": 5,
          "col": 5
        }
      ],
      "optimalScore": 81
    },
    {
      "size": 6,
      "start": {
        "row": 3,
        "col": 0
      },
      "end": {
        "row": 5,
        "col": 3
      },
      "values": [
        [
          1,
          -4,
          5,
          -1,
          -1,
          8
        ],
        [
          -5,
          6,
          5,
          -3,
          -7,
          8
        ],
        [
          5,
          -3,
          -3,
          9,
          8,
          -9
        ],
        [
          0,
          -5,
          9,
          -8,
          8,
          9
        ],
        [
          -3,
          4,
          -2,
          -4,
          2,
          -4
        ],
        [
          1,
          -2,
          7,
          0,
          -8,
          -9
        ]
      ],
      "solution": [
        {
          "row": 3,
          "col": 0
        },
        {
          "row": 2,
          "col": 0
        },
        {
          "row": 2,
          "col": 1
        },
        {
          "row": 1,
          "col": 1
        },
        {
          "row": 1,
          "col": 2
        },
        {
          "row": 0,
          "col": 2
        },
        {
          "row": 0,
          "col": 3
        },
        {
          "row": 0,
          "col": 4
        },
        {
          "row": 0,
          "col": 5
        },
        {
          "row": 1,
          "col": 5
        },
        {
          "row": 2,
          "col": 5
        },
        {
          "row": 3,
          "col": 5
        },
        {
          "row": 3,
          "col": 4
        },
        {
          "row": 2,
          "col": 4
        },
        {
          "row": 2,
          "col": 3
        },
        {
          "row": 2,
          "col": 2
        },
        {
          "row": 3,
          "col": 2
        },
        {
          "row": 4,
          "col": 2
        },
        {
          "row": 4,
          "col": 1
        },
        {
          "row": 5,
          "col": 1
        },
        {
          "row": 5,
          "col": 2
        },
        {
          "row": 5,
          "col": 3
        }
      ],
      "optimalScore": 70
    }
  ]
};
